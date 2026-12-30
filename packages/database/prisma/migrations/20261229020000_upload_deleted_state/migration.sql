-- A deleted upload reference is terminal for the remainder of its retry window.
ALTER TYPE "UploadSlotState" ADD VALUE 'deleted';
