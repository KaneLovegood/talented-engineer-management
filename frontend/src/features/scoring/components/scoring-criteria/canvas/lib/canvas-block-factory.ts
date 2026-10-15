import type {
  CanvasBlockType,
  CanvasDocumentBlock,
} from '@/features/admission-cycles/types/application-form-template.types';

/** Tạo một khối canvas mới theo loại (logic tách từ ApplicationFormCanvas.addNewBlock). */
export function createCanvasBlock(type: CanvasBlockType): CanvasDocumentBlock {
  const newId = `blk-${Date.now()}`;

  switch (type) {
    case 'CUSTOM_LINE_1COL':
      return {
        id: newId,
        type: 'CUSTOM_LINE_1COL',
        content: 'Thông tin bổ sung:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'CUSTOM_LINE_2COL':
      return {
        id: newId,
        type: 'CUSTOM_LINE_2COL',
        leftTitle: 'Thông tin 1:',
        rightTitle: 'Thông tin 2:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'ACHIEVEMENT_CUSTOM':
      return {
        id: newId,
        type: 'ACHIEVEMENT_CUSTOM',
        content: 'Tiêu chí / Thành tích bổ sung:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'LOCATION_DATE':
      return {
        id: newId,
        type: 'LOCATION_DATE',
        content: 'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...',
        style: {
          align: 'right',
          fontSize: 11,
          fontWeight: 'normal',
          fontStyle: 'italic',
          textDecoration: 'none',
          marginTop: 8,
          marginBottom: 8,
        },
      };

    case 'SIGNATURE':
      return {
        id: newId,
        type: 'SIGNATURE',
        leftTitle: '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>',
        leftSubtitle: '<em>(Ký và ghi rõ họ tên)</em>',
        leftAlign: 'center',
        rightTitle: '<strong>Kính đơn</strong>',
        rightSubtitle: '<em>(Sinh viên ký và ghi rõ họ tên)</em>',
        rightAlign: 'center',
        style: {
          align: 'center',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 4,
          marginBottom: 10,
        },
      };

    case 'DIVIDER':
      return {
        id: newId,
        type: 'DIVIDER',
        style: {
          align: 'center',
          fontSize: 11,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 8,
          marginBottom: 8,
        },
      };

    case 'CUSTOM_TEXT':
    default:
      return {
        id: newId,
        type: 'CUSTOM_TEXT',
        content: 'Khối văn bản ghi chú hoặc cam kết mới...',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 4,
          marginBottom: 4,
        },
      };
  }
}
