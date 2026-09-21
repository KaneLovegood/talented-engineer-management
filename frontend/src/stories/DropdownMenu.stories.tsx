import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Edit, MoreVertical, Shield, Trash2, UserCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const meta = {
  title: 'UI/DropdownMenu',
  component: DropdownMenu,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button variant="outline" size="sm" className="gap-2" {...props}>
            <span>Thao tác</span>
            <MoreVertical className="size-4" />
          </Button>
        )}
      />
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Quản lý tài khoản</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <Edit className="size-4 text-slate-500" />
            <span>Chỉnh sửa thông tin</span>
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Shield className="size-4 text-slate-500" />
            <span>Xem quyền hạn</span>
          </DropdownMenuItem>
          <DropdownMenuItem>
            <UserCheck className="size-4 text-slate-500" />
            <span>Gán quyền điều phối</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive>
          <Trash2 className="size-4" />
          <span>Vô hiệu hóa tài khoản</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};
