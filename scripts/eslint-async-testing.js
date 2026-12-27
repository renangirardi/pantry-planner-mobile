// Lint rule for the tests and testing/: refuses what Testing Library 14 drops or makes async.
// There `render`, `fireEvent` and `act` return promises and `UNSAFE_*` is gone, while version 13
// accepts both forms, so nothing else would fail.
const ASYNC_CALLS = new Set(['render', 'renderRouter', 'renderApp', 'fireEvent', 'act']);
const REMOVED = /^(UNSAFE_\w+|findByType|findAllByType|findByProps|findAllByProps)$/;
// Nodes that hand their value on to their parent.
const PASSES_ON = new Set([
  'ChainExpression',
  'ConditionalExpression',
  'LogicalExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
]);

/** The name a call goes by: `fireEvent` for `fireEvent.press` too. */
function calledName({ callee }) {
  if (callee.type === 'Identifier') return callee.name;
  const { object } = callee;
  return object?.name === 'fireEvent' ? object.name : undefined;
}

/** The node that receives the value of `node`. */
function receiver(node) {
  let value = node;
  while (PASSES_ON.has(value.parent.type) && value.parent.test !== value) value = value.parent;
  return { value, parent: value.parent };
}

function isAwaitedOrReturned(node) {
  const { value, parent } = receiver(node);
  if (parent.type === 'AwaitExpression' || parent.type === 'ReturnStatement') return true;
  return parent.type === 'ArrowFunctionExpression' && parent.body === value;
}

/** `void fireEvent...`, directly in the callback of an `act` that is waited for. */
function isDeliberateNonWait(node) {
  const { parent } = receiver(node);
  if (calledName(node) !== 'fireEvent' || parent.operator !== 'void') return false;
  let callback = parent;
  while (callback && !/Function/.test(callback.type)) callback = callback.parent;
  const act = callback?.parent;
  if (act?.type !== 'CallExpression' || calledName(act) !== 'act') return false;
  return act.arguments[0] === callback && isAwaitedOrReturned(act);
}

const nameOf = (key, computed) => {
  if (key.type === 'Literal') return String(key.value);
  return computed ? '' : key.name;
};

module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      floating:
        '`{{name}}` is async in Testing Library 14: await or return it. For a press that must ' +
        'not wait, write `void fireEvent...` inside an awaited `act`.',
      removed: '`{{name}}` is not in Testing Library 14: use a query or testing/lookups.',
    },
  },
  create(context) {
    const refuseRemoved = (node, key, computed) => {
      const name = nameOf(key, computed);
      if (REMOVED.test(name)) context.report({ node, messageId: 'removed', data: { name } });
    };
    return {
      CallExpression(node) {
        const name = calledName(node);
        if (!ASYNC_CALLS.has(name)) return;
        if (isAwaitedOrReturned(node) || isDeliberateNonWait(node)) return;
        context.report({ node, messageId: 'floating', data: { name } });
      },
      MemberExpression: (node) => refuseRemoved(node, node.property, node.computed),
      'ObjectPattern > Property': (node) => refuseRemoved(node, node.key, node.computed),
    };
  },
};
