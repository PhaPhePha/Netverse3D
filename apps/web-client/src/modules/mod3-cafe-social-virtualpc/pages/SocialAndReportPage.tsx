// Trang Ban be, Lich su phien ngoi may va Bao cao vi pham (D05 Desktop / M05 Mobile)
import { useState, type FormEvent } from 'react';
import { Clock, Flag, Monitor, Send, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  MOCK_FRIENDS,
  MOCK_SEAT_HISTORY,
} from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Tabs,
} from '@/shared/components/ui';
import { useUiStore } from '@/shared/stores';

const REPORT_REASONS = [
  'Ngôn từ không phù hợp',
  'Quấy rối người chơi khác',
  'Lạm dụng hoặc phá rối phòng 3D',
  'Nội dung tiệm Net không phù hợp',
];

export function SocialAndReportPage() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<'friends' | 'history'>('friends');
  const [targetName, setTargetName] = useState('');
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [formError, setFormError] = useState('');

  // Kiem tra du lieu dau vao roi bao thanh cong; chua goi API that, se noi vao abuse_reports o Sprint 3
  const handleSubmitReport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!targetName.trim() || !details.trim()) {
      setFormError('Vui lòng nhập đối tượng và mô tả ngắn gọn nội dung vi phạm.');
      return;
    }

    setFormError('');
    addToast({
      type: 'success',
      title: 'Đã ghi nhận báo cáo',
      description: `Báo cáo liên quan tới "${targetName.trim()}" đã được chuyển về hệ thống kiểm duyệt.`,
    });
    setTargetName('');
    setDetails('');
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-text-primary">
          Bạn bè & Báo cáo
        </h1>
        <p className="mt-1 text-xs text-text-secondary">
          Theo dõi bạn bè đang chơi, xem lịch sử ngồi máy và gửi báo cáo vi phạm.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        {/* Cot trai: Chuyen doi giua Ban be va Lich su ngoi may */}
        <div className="flex flex-col gap-4">
          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'friends' | 'history')}
            items={[
              { id: 'friends', label: 'Bạn bè', badge: MOCK_FRIENDS.length, icon: <Users className="h-4 w-4" /> },
              { id: 'history', label: 'Lịch sử ngồi máy', badge: MOCK_SEAT_HISTORY.length, icon: <Clock className="h-4 w-4" /> },
            ]}
          />

          {activeTab === 'friends' ? (
            <Card>
              <CardContent className="flex flex-col divide-y divide-border p-0">
                {MOCK_FRIENDS.map((friend) => (
                  <div
                    key={friend.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-primary">
                        @{friend.username}
                      </p>
                      <p className="truncate text-xs text-text-secondary">
                        {friend.status === 'in_room'
                          ? `Đang ở ${friend.cafeName}`
                          : friend.status === 'online'
                            ? 'Đang trực tuyến'
                            : 'Ngoại tuyến'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          friend.status === 'in_room'
                            ? 'accent'
                            : friend.status === 'online'
                              ? 'success'
                              : 'neutral'
                        }
                        dot
                      >
                        {friend.status === 'in_room'
                          ? 'Trong phòng'
                          : friend.status === 'online'
                            ? 'Online'
                            : 'Offline'}
                      </Badge>

                      {friend.cafeId && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => navigate(`/room/${friend.cafeId}`)}
                        >
                          Vào cùng
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex flex-col divide-y divide-border p-0">
                {MOCK_SEAT_HISTORY.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-bg-elevated text-accent">
                        <Monitor className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {item.cafeName} · {item.seatLabel}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {item.packageName} ({item.durationMinutes} phút)
                        </p>
                      </div>
                    </div>

                    <span className="text-xs text-text-muted">{item.dateLabel}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Cot phai: Form bao cao vi pham toi gian */}
        <Card className="h-fit">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-danger" />
              <CardTitle>Báo cáo vi phạm</CardTitle>
            </div>
            <CardDescription>Gửi thông tin để quản trị viên kiểm tra và xử lý.</CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmitReport} className="flex flex-col gap-3.5">
              <Input
                label="Người chơi hoặc tiệm Net"
                placeholder="Ví dụ: @username hoặc CyberZone Q1"
                value={targetName}
                onChange={(e) => setTargetName(e.target.value)}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="report-reason" className="text-xs font-medium text-text-secondary">
                  Lý do báo cáo
                </label>
                <select
                  id="report-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-border bg-bg-elevated px-3 text-sm text-text-primary focus:border-accent focus:outline-none"
                >
                  {REPORT_REASONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="report-details" className="text-xs font-medium text-text-secondary">
                  Mô tả ngắn
                </label>
                <textarea
                  id="report-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Nêu ngắn gọn hành vi hoặc thời điểm xảy ra..."
                  className="w-full resize-none rounded-[10px] border border-border bg-bg-elevated px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs text-danger">
                  {formError}
                </p>
              )}

              <Button type="submit" variant="danger" leftIcon={<Send className="h-3.5 w-3.5" />}>
                Gửi báo cáo
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
