import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

import Modal from 'components/Modal';

import { importDataFromFile } from 'services/backup-service';
import { NewerBackupError } from 'utils/backup-validation';

interface ImportBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  isProcessing: boolean;
  onProcessingChange: (isProcessing: boolean) => void;
}

// Nothing from the file is quoted: it is the user's data.
function showImportError(error: unknown) {
  const isNewer = error instanceof NewerBackupError;

  Toast.show({
    type: 'customError',
    text1: isNewer ? 'Update the app to import this backup.' : 'The selected file is invalid.',
    text2: isNewer
      ? 'It was made by a newer version.'
      : 'Please select a valid backup file to import.',
  });
}

export default function ImportBackupModal({
  isOpen,
  onClose,
  isProcessing,
  onProcessingChange,
}: ImportBackupModalProps) {
  const router = useRouter();

  const handleConfirmImport = async () => {
    onProcessingChange(true);
    try {
      const success = await importDataFromFile();
      onClose();
      if (success) {
        Toast.show({
          type: 'customSuccess',
          text1: 'Your data has been restored!',
          text2: 'It is time to shop!',
        });
        router.replace('/');
      }
    } catch (error) {
      console.log('Error: ', error);
      onClose();
      showImportError(error);
    } finally {
      onProcessingChange(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirmImport}
      title="Import Warning"
      confirmText="Yes, Replace"
      confirmVariant="danger"
      isLoading={isProcessing}>
      <Text className="text-base text-zinc-300">
        Importing a backup file will{' '}
        <Text className="font-bold text-red-400">replace and delete</Text> all your current data.
        Older backups have no categories. If you import one, your current categories are kept. Do
        you wish to continue?
      </Text>
    </Modal>
  );
}
