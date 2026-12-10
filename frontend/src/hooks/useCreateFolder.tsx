import { useState, useEffect } from 'react';
import { Dialog } from '../Components/Dialog/Dialog';
import { DialogError, DialogSuccess, Input } from '../styles/Base';
import { GetFilteredFoldersInfo, CreateFolder } from '../../wailsjs/go/app/App';
import styled from 'styled-components';

function useDebounce(value: string, delay = 400) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export function useCreateFolder(callback: () => void, parentId: number | null) {

  const [confirmCreate, handleConfirmCreate] = useState(false);
  const [loading, setLoading] = useState(false);

  const [fetchNameError, setFetchNameError] = useState<null | string>(null)
  const [fetchNameSuccess, setFetchNameSuccess] = useState<null | string>(null)

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 400);

  useEffect(() => {
    const fetchFolders = async (name: string) => {
      try {
        setLoading(true);
        setFetchNameError(null);
        const foldersData = await GetFilteredFoldersInfo(name, parentId);

        if (foldersData.length > 0) {
          setFetchNameError('Folder name is taken')
        } else {
          setFetchNameSuccess('Folder name available')
        }
      } catch (err) {
        console.error('Failed to fetch folder info:', err);
        setFetchNameError('Failed to fetch folder info')
      } finally {
        setLoading(false);
      }
    };

    if (debouncedQuery) {
      fetchFolders(debouncedQuery)
    }
  }, [debouncedQuery]);


  const cleanup = () => {
    handleConfirmCreate(false)
    setFetchNameError(null)
    setFetchNameSuccess(null)
    setQuery('')
  }

  const confirmCreation = async () => {
    try {
      setLoading(true);
      setFetchNameError(null);
      await CreateFolder(query, parentId || null);
      cleanup()
      callback()
    } catch (err) {
      console.error('Failed to fetch folder info:', err);
      setFetchNameError('Failed to fetch folder info')
    } finally {
      setLoading(false);
    }
  }

  const confirmCreateDialog = (
    <Dialog
      isOpen={confirmCreate}
      onClose={() => { handleConfirmCreate(false) }}
      onConfirm={() => {
        if (fetchNameSuccess) {
          console.log('confirm')
          confirmCreation()
        }
      }}
      confirmButtonText="CREATE"
      title={'Create folder'}
    >
      <p>
        Create a new folder in the current directory
      </p>

      <Input
        type="text"
        id="create-folder-name"
        maxLength={1000}
        value={query}
        onChange={(e) => {
          if (fetchNameError) {
            setFetchNameError(null)
          }
          if (fetchNameSuccess) {
            setFetchNameSuccess(null)
          }
          e.stopPropagation()
          setQuery(e.target.value)
        }}
        placeholder="Enter folder name"
        disabled={false}
      />

      <DialogCommentBox>
        {fetchNameError && (
          <DialogError>{fetchNameError}</DialogError>
        )}

        {fetchNameSuccess && (
          <DialogSuccess>{fetchNameSuccess}</DialogSuccess>
        )}
      </DialogCommentBox>
    </Dialog>
  )

  return {
    confirmCreateDialog,
    handleConfirmCreate,
    createLoading: loading,
  };
}


const DialogCommentBox = styled.div`
  min-height: 50px;
  padding-top: ${({ theme }) => theme.spacing.sm};
  > p {
    margin: 0; 
  }
`