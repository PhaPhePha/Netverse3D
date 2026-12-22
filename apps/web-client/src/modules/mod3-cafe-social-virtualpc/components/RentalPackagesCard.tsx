// Bang goi thue may ao hien co cua tiem trong trang Tong quan chu tiem
import { useNavigate } from 'react-router-dom';
import { MOCK_RENTAL_PACKAGES } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui';

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function RentalPackagesCard() {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle>Gói thuê máy ảo</CardTitle>
        <Button size="sm" variant="secondary" onClick={() => navigate('/owner/packages')}>
          Quản lý gói
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-y border-border bg-bg-base/50 text-text-muted">
                <th className="px-5 py-2.5 font-medium">Tên gói</th>
                <th className="px-5 py-2.5 font-medium">Thời lượng</th>
                <th className="px-5 py-2.5 font-medium">Đơn giá</th>
                <th className="px-5 py-2.5 text-right font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {MOCK_RENTAL_PACKAGES.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-bg-elevated/40">
                  <td className="px-5 py-3 font-medium text-text-primary">{pkg.name}</td>
                  <td className="px-5 py-3 text-text-secondary">{pkg.durationMinutes} phút</td>
                  <td className="px-5 py-3 text-text-primary">{formatVnd(pkg.priceVnd)}</td>
                  <td className="px-5 py-3 text-right">
                    <Badge variant={pkg.isActive ? 'success' : 'neutral'} dot>
                      {pkg.isActive ? 'Đang bán' : 'Tạm ẩn'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
