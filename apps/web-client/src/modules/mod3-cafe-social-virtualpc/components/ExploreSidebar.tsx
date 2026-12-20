// Cot phu trang Kham pha: trang thai goi thue may ao va danh sach ban be dang online
import { Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MOCK_FRIENDS } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui';
import { useRoomStore } from '@/shared/stores';

export function ExploreSidebar() {
  const navigate = useNavigate();
  const entitlement = useRoomStore((s) => s.entitlement);
  const onlineFriends = MOCK_FRIENDS.filter((f) => f.status !== 'offline');

  return (
    <aside className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Gói thuê hiện tại</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {entitlement && entitlement.status === 'ACTIVE' ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-secondary">Trạng thái</span>
                <Badge variant="success" dot>
                  Còn hiệu lực
                </Badge>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-text-secondary tabular-nums">
                <Clock className="h-3.5 w-3.5 text-accent" />
                <span>Còn lại khoảng {Math.ceil(entitlement.remainingSeconds / 60)} phút</span>
              </div>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-text-secondary">
              Chưa có gói thuê máy ảo đang hoạt động. Bạn có thể mua gói qua PayOS bất cứ lúc nào.
            </p>
          )}
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            onClick={() => navigate('/payments')}
          >
            Xem gói thuê &amp; PayOS
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Bạn bè online</CardTitle>
            <Badge variant="neutral" className="tabular-nums">
              {onlineFriends.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {onlineFriends.map((friend) => (
            <div
              key={friend.id}
              className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-bg-elevated/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-text-primary">
                  @{friend.username}
                </p>
                <p className="truncate text-[11px] text-text-muted">
                  {friend.cafeName ?? 'Đang trực tuyến'}
                </p>
              </div>

              {friend.cafeId ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-accent"
                  onClick={() => navigate(`/room/${friend.cafeId}`)}
                >
                  Vào cùng
                </Button>
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-label="Online" />
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </aside>
  );
}
