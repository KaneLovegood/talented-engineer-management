import type { ColorSectionConfig } from '../../types/appearance-theme.types';

export const SPECIALIZED_SECTIONS: ColorSectionConfig[] = [
  {
    id: 'button',
    title: 'Nút thao tác',
    description:
      'Chỉnh nền, chữ, hover và viền của từng loại nút. Không đổi màu sidebar hoặc tiêu đề.',
    fields: [
      {
        key: 'buttonBackground',
        label: 'Nền nút chính',
        description: 'Chỉ nền nút thao tác chính.',
      },
      {
        key: 'primaryForeground',
        label: 'Chữ nút chính',
        description: 'Chữ và icon trên nút chính.',
      },
      {
        key: 'buttonHover',
        label: 'Nút chính khi rê chuột',
        description: 'Nền hover của nút chính.',
      },
      { key: 'buttonBorder', label: 'Viền nút chính', description: 'Viền nút chính.' },
      { key: 'secondary', label: 'Nền nút phụ', description: 'Chỉ nền nút thao tác phụ.' },
      {
        key: 'secondaryForeground',
        label: 'Chữ nút phụ',
        description: 'Chữ và icon trên nút phụ.',
      },
      {
        key: 'secondaryHover',
        label: 'Nút phụ khi rê chuột',
        description: 'Nền hover của nút phụ.',
      },
      { key: 'secondaryBorder', label: 'Viền nút phụ', description: 'Viền nút phụ.' },
    ],
  },
  {
    id: 'sidebar',
    title: 'Thanh điều hướng & Header',
    description: 'Màu riêng cho sidebar, thanh header và menu điều hướng. Không phụ thuộc màu nút.',
    fields: [
      {
        key: 'sidebarBackground',
        label: 'Nền sidebar & header',
        description: 'Nền thanh bên, thanh header và menu trên điện thoại.',
      },
      {
        key: 'sidebarHeading',
        label: 'Tiêu đề nhóm',
        description: 'Chữ tiêu đề nhóm trong sidebar.',
      },
      {
        key: 'sidebarText',
        label: 'Chữ và icon thường',
        description: 'Mục điều hướng chưa được chọn.',
      },
      {
        key: 'sidebarActiveText',
        label: 'Chữ và icon đang chọn',
        description: 'Màu nội dung mục đang chọn.',
      },
      {
        key: 'sidebarActiveBackground',
        label: 'Nền mục đang chọn',
        description: 'Nền mục điều hướng đang chọn.',
      },
      {
        key: 'sidebarHover',
        label: 'Nền khi rê chuột',
        description: 'Nền mục điều hướng khi hover.',
      },
    ],
  },
  {
    id: 'content',
    title: 'Tiêu đề và liên kết',
    description: 'Tách màu tiêu đề trang và liên kết khỏi nút và thanh điều hướng.',
    fields: [
      { key: 'headingColor', label: 'Tiêu đề trang', description: 'Tiêu đề dùng PageHeader.' },
      { key: 'linkColor', label: 'Liên kết', description: 'Liên kết màu nhấn và nút dạng link.' },
    ],
  },
];
