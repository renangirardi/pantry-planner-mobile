/* global jest */
// In-memory stand-in for expo-file-system: what a test writes, it can read back.
export const files = new Map<string, string>();

class File {
  uri: string;
  constructor(...parts: string[]) {
    this.uri = parts.join('/');
  }
  // Async as in expo-file-system 58.
  async write(content: string) {
    files.set(this.uri, content);
  }
  async text() {
    return files.get(this.uri);
  }
}

export const pickedFolder = {
  createFile: (name: string) => new File('picked-folder', name),
};

export const fileSystem = {
  Paths: { document: 'doc' },
  File,
  Directory: { pickDirectoryAsync: jest.fn() },
};
