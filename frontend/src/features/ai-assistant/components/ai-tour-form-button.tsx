'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';

import { useAiAssistantStore } from '../ai-assistant.store';
import { collectFormTourSteps } from '../lib/tour-form';

export function AiTourFormButton() {
  const insertSteps = useAiAssistantStore((state) => state.insertTourSteps);
  const [message, setMessage] = useState('');
  return (
    <div className="mt-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => {
          const steps = collectFormTourSteps(window.location.pathname + window.location.search);
          if (!steps.length) {
            setMessage(
              'Mở biểu mẫu hoặc tab cần thao tác trước. Chỉ những ô đang hiển thị, có nhãn và cho phép nhập mới được hướng dẫn.',
            );
            return;
          }
          setMessage('');
          insertSteps(steps);
        }}
      >
        Hướng dẫn từng ô trên biểu mẫu
      </Button>
      {message && (
        <p role="status" className="text-fg-muted mt-2 text-xs">
          {message}
        </p>
      )}
    </div>
  );
}
