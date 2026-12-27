// Brief upgrade-expo-sdk, edge case "The suite cannot see the real file system": `write` is async
// in expo-file-system 58, so an export must wait for it.
import * as Sharing from 'expo-sharing';
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';

import { exportDataToDevice, exportDataToShare } from 'services/backup-service';
import { pickedFolder } from 'testing/file-system';
import { settle, watch } from 'testing/held-storage';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const EXPORTS = [
  { name: 'share', platform: 'android', run: exportDataToShare, shares: 1 },
  { name: 'save to an Android folder', platform: 'android', run: exportDataToDevice, shares: 0 },
  { name: 'save on iOS', platform: 'ios', run: exportDataToDevice, shares: 1 },
] as const;

beforeEach(() => {
  jest.mocked(Sharing.isAvailableAsync).mockReset().mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockReset();
  jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(pickedFolder as never);
});

afterEach(() => jest.restoreAllMocks());

describe.each(EXPORTS)('export by $name', ({ platform, run, shares }) => {
  beforeEach(() => void jest.replaceProperty(Platform, 'OS', platform));

  it('neither succeeds nor shares while the file is being written', async () => {
    let finish!: () => void;
    const written = new Promise<void>((resolve) => (finish = resolve));
    const write = jest.spyOn(File.prototype, 'write').mockReturnValue(written);

    const exported = run();
    const state = watch(exported);
    await settle();

    expect(write).toHaveBeenCalledTimes(1);
    expect(state.done).toBe(false);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();

    finish();

    await expect(exported).resolves.toBe(true);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(shares);
  });

  it('fails, and never shares, when the write is rejected', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(File.prototype, 'write').mockRejectedValue(new Error('no space left'));

    await expect(run()).rejects.toThrow('no space left');

    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});
