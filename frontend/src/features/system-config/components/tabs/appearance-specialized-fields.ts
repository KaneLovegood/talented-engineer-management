import type { ColorSectionConfig } from '../../types/appearance-theme.types';

export const SPECIALIZED_SECTIONS: ColorSectionConfig[] = [
  {
    id: 'button',
    title: 'Nút thao tác',
    description: 'Chỉnh màu nền, chữ, viền và trạng thái khi di chuột của nút chính và nút phụ.',
    fields: [
      {
        key: 'buttonBackground',
        label: 'Nền nút chính',
        description: 'Chỉ nền nút thao tác chính.',
      },
      {
        key: 'primaryForeground',
        label: 'Chữ nút chính',
        description: 'Chữ và biểu tượng trên nút chính.',
      },
      {
        key: 'buttonHover',
        label: 'Nút chính khi rê chuột',
        description: 'Nền nút chính khi di chuột.',
      },
      { key: 'buttonBorder', label: 'Viền nút chính', description: 'Viền nút chính.' },
      { key: 'secondary', label: 'Nền nút phụ', description: 'Chỉ nền nút thao tác phụ.' },
      {
        key: 'secondaryForeground',
        label: 'Chữ nút phụ',
        description: 'Chữ và biểu tượng trên nút phụ.',
      },
      {
        key: 'secondaryHover',
        label: 'Nút phụ khi rê chuột',
        description: 'Nền nút phụ khi di chuột.',
      },
      { key: 'secondaryBorder', label: 'Viền nút phụ', description: 'Viền nút phụ.' },
    ],
  },
  {
    id: 'sidebar',
    title: 'Thanh điều hướng và đầu trang',
    description: 'Chọn màu cho thanh bên, thanh đầu trang và các mục trong trình đơn.',
    fields: [
      {
        key: 'sidebarBackground',
        label: 'Nền thanh điều hướng',
        description: 'Nền thanh bên, thanh đầu trang và trình đơn trên điện thoại.',
      },
      {
        key: 'sidebarHeading',
        label: 'Tiêu đề nhóm',
        description: 'Tiêu đề nhóm trong thanh bên.',
      },
      {
        key: 'sidebarText',
        label: 'Chữ và biểu tượng',
        description: 'Mục điều hướng chưa được chọn.',
      },
      {
        key: 'sidebarActiveText',
        label: 'Chữ mục đang chọn',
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
        description: 'Nền mục điều hướng khi di chuột.',
      },
    ],
  },
  {
    id: 'content',
    title: 'Tiêu đề và liên kết',
    description: 'Chọn màu riêng cho tiêu đề trang và các liên kết.',
    fields: [
      { key: 'headingColor', label: 'Tiêu đề trang', description: 'Tiêu đề ở đầu trang.' },
      { key: 'linkColor', label: 'Liên kết', description: 'Liên kết và nút dạng văn bản.' },
    ],
  },
];
