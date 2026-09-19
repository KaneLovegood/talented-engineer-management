import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';

function FilePreviewModalDemo({ initialFile }: { initialFile: PreviewFile | null }) {
  const [file, setFile] = useState<PreviewFile | null>(initialFile);

  return (
    <div className="flex flex-col items-center gap-4 p-8">
      <Button onClick={() => setFile(initialFile)}>
        Mở xem trước tệp ({initialFile?.originalName})
      </Button>
      <FilePreviewModal file={file} onClose={() => setFile(null)} />
    </div>
  );
}

const meta = {
  title: 'UI/FilePreviewModal',
  component: FilePreviewModal,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  args: {
    file: null,
    onClose: () => {},
  },
} satisfies Meta<typeof FilePreviewModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ImagePreview: Story = {
  render: () => (
    <FilePreviewModalDemo
      initialFile={{
        originalName: 'bang-diem-hoc-tap.png',
        url: '/default-avatar.svg',
        sizeBytes: 245000,
      }}
    />
  ),
};

export const PdfPreview: Story = {
  render: () => (
    <FilePreviewModalDemo
      initialFile={{
        originalName: 'chung-chi-tieng-anh.pdf',
        url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        sizeBytes: 1048576,
      }}
    />
  ),
};
