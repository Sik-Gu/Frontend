// 백엔드 DTO (SIKGU-BACKEND/Web/.../dto) 를 그대로 옮긴 타입

export type PostStatus = 'RECRUITING' | 'RECRUITED' | 'ORDERED' | 'SHIPPING' | 'DISTRIBUTED' | 'SETTLED' | 'CANCELLED';
export type Category = 'FOOD' | 'LIVING' | 'DAILY' | 'ETC';
export type ParticipationRole = 'HOST' | 'PARTICIPANT';
export type PaymentStatus = 'PAID' | 'REFUNDED';
export type ReceiptStatus = 'WAITING' | 'RECEIVED' | 'INQUIRING';
export type DistanceRange = 'WITHIN_500M' | 'WITHIN_1KM' | 'OVER_1KM';
export type PostSort = 'LATEST' | 'DEADLINE' | 'POPULAR' | 'PRICE';
export type LeaveReason = 'CHANGED_MIND' | 'PLACE_DISAGREEMENT';
export type MyPostTab = 'ONGOING' | 'DONE';
export type MyPostFilter = 'ALL' | 'HOST' | 'JOINED' | 'ACTION_REQUIRED';
export type ActionRequired = 'PROPOSE_PLACE' | 'AGREE_PLACE' | 'ORDER' | 'SHIP' | 'DISTRIBUTE' | 'CONFIRM_RECEIPT' | 'WRITE_REVIEW' | 'PAY_DEBT';
export type ChatRoomStatus = 'ONGOING' | 'CLOSED';
export type MessageType = 'TEXT' | 'IMAGE' | 'SYSTEM';
export type ImageType = 'POST' | 'RECEIPT' | 'INQUIRY' | 'REPORT' | 'CHAT';
export type ChargeMethod = 'KAKAOPAY' | 'TOSSPAY' | 'CARD';
export type PointTxType = 'CHARGE' | 'PAYMENT' | 'REFUND' | 'SETTLEMENT';
export type ReviewTag = 'PUNCTUAL' | 'CLEAN_SPLIT' | 'FAST_REPLY' | 'FAST_PAYMENT';

export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; hasNext: boolean; }

// ---------- 인증·회원 ----------
export interface EmailSendResponse { email: string; expiresInSec: number; }
export interface EmailVerifyResponse { verificationToken: string; expiresInSec: number; }
export interface SignupResponse { userId: number; nickname: string; }
export interface LoginResponse { accessToken: string; refreshToken: string; userId: number; nickname: string; }
export interface TokenResponse { accessToken: string; refreshToken: string; }

export interface LocationResponse { dongName: string; latitude: number; longitude: number; }
/** 좌표 조회 결과. 도로명 주소·우편번호는 화면 확인용 (저장하지 않음) */
export interface LocationLookup extends LocationResponse { roadAddress: string | null; postcode: string | null; }
export interface MeResponse {
  userId: number; nickname: string; email: string; universityName: string | null;
  location: LocationResponse | null; joinedAt: string; rating: number | null; reviewCount: number;
  tradeCount: number; postCounts: { ongoing: number; done: number; actionRequired: number };
  point: { availableBalance: number; heldAmount: number; unpaidDebt: number }; restricted: boolean;
  role: 'USER' | 'ADMIN';
}
export interface MyPostCard {
  post: PostCard; myRole: ParticipationRole; myUnits: number;
  actionRequired: ActionRequired | null; reviewProgress: { written: number; total: number } | null;
}
export interface ProfileResponse {
  userId: number; nickname: string; universityName: string | null; dongName: string | null; joinedAt: string;
  rating: number | null; reviewCount: number; tradeCount: number; mainCategories: Category[];
  tagCounts: { tag: ReviewTag; count: number }[];
  recentReviews: { reviewerNickname: string; postTitle: string; rating: number; content: string | null; createdAt: string }[];
  recentTrades: { postId: number; role: ParticipationRole; title: string; status: PostStatus; settledAt: string | null }[];
  isBlocked: boolean;
}

export interface ReceivedReview {
  reviewId: number; reviewerId: number; reviewerNickname: string; reviewerRole: ParticipationRole; postId: number;
  postTitle: string; rating: number; tags: ReviewTag[]; content: string | null; createdAt: string;
}

// ---------- 공구 ----------
export interface PostCard {
  postId: number; title: string; thumbnailUrl: string | null; imageUrls: string[]; category: Category; unitPrice: number; baseUnit: string;
  totalUnits: number; filledUnits: number; participantCount: number; dongName: string; distance: DistanceRange | null;
  status: PostStatus; viewCount: number; deadlineAt: string; createdAt: string;
}
export interface PostCreateRequest {
  title: string; productName: string; productLink?: string; category: Category; content?: string;
  imageUrls: string[]; baseUnit: string; totalUnits: number; totalPrice: number; hostUnits: number;
}
/** PATCH /api/posts/{id}: 모집중이고 다른 참여자가 없을 때만. 가격·단위는 못 바꾼다 */
export interface PostUpdateRequest {
  title?: string; productName?: string; productLink?: string; category?: Category; content?: string; imageUrls?: string[];
}
export interface PostCreateResponse { postId: number; chatRoomId: number | null; unitPrice: number; paidPoint: number; balanceAfter: number; }
export interface PostCancelResponse { postId: number; postStatus: PostStatus; refundedCount: number; refundedPoint: number; }
export interface StatusTimeline {
  recruitedAt: string | null; orderedAt: string | null; shippedAt: string | null;
  distributedAt: string | null; settledAt: string | null; cancelledAt: string | null;
}
export interface HostSummary { userId: number; nickname: string; rating: number | null; tradeCount: number; mainCategories: Category[]; }
export interface ParticipantSummary {
  userId: number; nickname: string; role: ParticipationRole; units: number; rating: number | null;
  tradeCount: number; mainCategories: Category[]; placeAgreed: boolean;
}
export interface DistributionPlaceInfo {
  name: string | null; latitude: number | null; longitude: number | null; proposedAt: string | null;
  agreedCount: number; memberCount: number; allAgreed: boolean; myAgreed: boolean | null;
}
export interface MyParticipation { role: ParticipationRole; units: number; paymentStatus: PaymentStatus; receiptStatus: ReceiptStatus; }
export interface PostDetail {
  postId: number; title: string; productName: string; productLink: string | null; category: Category; content: string | null;
  imageUrls: string[]; baseUnit: string; totalUnits: number; filledUnits: number; participantCount: number;
  unitPrice: number; totalPrice: number; status: PostStatus; statusTimeline: StatusTimeline; dongName: string;
  distance: DistanceRange | null; distributionPlace: DistributionPlaceInfo | null; deadlineAt: string; viewCount: number;
  createdAt: string; host: HostSummary; participants: ParticipantSummary[] | null; me: MyParticipation | null;
  maxSelectableUnits: number; chatRoomId: number | null;
}

// ---------- 참여·주문 ----------
export interface JoinResponse { participationId: number; paidPoint: number; balanceAfter: number; postStatus: PostStatus; chatRoomId: number | null; }
export interface LeaveResponse { refundedPoint: number; balanceAfter: number; postStatus: PostStatus; leaveReason: LeaveReason; }
export interface ParticipantStatus {
  userId: number; nickname: string; role: ParticipationRole; units: number; paidPoint: number;
  paymentStatus: PaymentStatus; receiptStatus: ReceiptStatus; isMe: boolean;
}
export interface ParticipationStatusResponse { paidCount: number; receivedCount: number; totalCount: number; participants: ParticipantStatus[]; }
export interface OrderDetail {
  orderId: number; courier: string | null; trackingNumber: string | null; totalPrice: number; receiptImageUrls: string[];
  registeredAt: string; distributeAt: string | null; distributePlace: string | null; heldPoint: number;
}
export interface ReceiptResult { receiptStatus: ReceiptStatus; postStatus: PostStatus; }

// ---------- 포인트 ----------
export interface PointMe { availableBalance: number; heldAmount: number; updatedAt: string | null; }
export type PgProvider = 'TOSS' | 'MOCK';
/** pgProvider 가 TOSS 면 clientKey 로 토스 결제창을, MOCK 이면 가짜 결제창을 연다 */
export interface ChargePrepareResponse { orderId: string; amount: number; orderName: string; pgProvider: PgProvider; clientKey: string | null; }
export interface ChargeConfirmResponse { orderId: string; chargedPoint: number; balanceAfter: number; }
export interface PointTransaction {
  transactionId: number; type: PointTxType; description: string; amount: number;
  balanceAfter: number; postId: number | null; createdAt: string;
}

// ---------- 채팅 ----------
export interface ChatRoomSummary {
  chatRoomId: number; postId: number; name: string; thumbnailUrl: string | null; lastMessage: string | null;
  lastMessageType: MessageType | null; lastMessageAt: string | null; unreadCount: number; participantCount: number;
}
export interface ChatRoomDetail {
  chatRoomId: number; name: string; status: ChatRoomStatus; participantCount: number;
  participants: { userId: number; nickname: string; role: ParticipationRole }[];
  post: { postId: number; title: string; thumbnailUrl: string | null; status: PostStatus; unitPrice: number; filledUnits: number; totalUnits: number };
  /** 나눔 장소 합의 현황 (제안 전이면 null). 채팅에서 바로 동의할 때 쓴다 */
  distributionPlace: DistributionPlaceInfo | null;
  myRole: ParticipationRole;
}
export interface ChatMessage {
  chatRoomId?: number; messageId: number; type: MessageType; senderId: number | null; senderNickname: string | null;
  content: string | null; imageUrl: string | null; sentAt: string;
}
export interface MessagePage { messages: ChatMessage[]; nextCursor: number | null; hasNext: boolean; }

// ---------- 후기 ----------
export interface ReviewTarget { userId: number; nickname: string; role: ParticipationRole; units: number; written: boolean; }
export interface ReviewTargetsResponse {
  postId: number; postTitle: string; postStatus: PostStatus; myRole: ParticipationRole;
  settledAt: string | null; writableUntil: string | null; canWrite: boolean; targets: ReviewTarget[];
}
export interface ReviewItem { targetUserId: number; rating: number; tags: ReviewTag[]; content?: string; }

// ---------- 신고 ----------
export type ReportReason = 'CHAT_ABUSE' | 'TRADE_VIOLATION' | 'ETC';
export type ViolationStage = 'RECRUITING' | 'PAYMENT' | 'ORDER' | 'RECEIPT' | 'SHIPPING' | 'DISTRIBUTION';
export interface ReportCreateRequest {
  targetUserId: number; reason: ReportReason;
  detail?: { messageIds?: number[]; violationStage?: ViolationStage };
  content?: string; imageUrls?: string[];
}
export interface ReportCreateResponse { reportId: number; status: 'PENDING' | 'DONE'; }

// ---------- 알림 ----------
export type NotificationType =
  | 'JOINED' | 'UNITS_ADDED' | 'LEFT' | 'RECRUITED' | 'PLACE_PROPOSED' | 'PLACE_ALL_AGREED'
  | 'ORDERED' | 'SHIPPED' | 'DISTRIBUTION_SCHEDULED' | 'SETTLED' | 'CANCELLED' | 'EXPIRED';
export interface NotificationItem {
  notificationId: number; type: NotificationType; message: string; postId: number | null; read: boolean; createdAt: string;
}

// ---------- 관리자 ----------
export type ReportStatus = 'PENDING' | 'DONE';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';
export interface AdminUser {
  userId: number; nickname: string; email: string; role: 'USER' | 'ADMIN'; status: UserStatus; suspendedUntil: string | null;
}
export interface AdminReport {
  reportId: number; reason: ReportReason; violationStage: ViolationStage | null; content: string | null; imageUrls: string[];
  messages: { messageId: number; type: MessageType; content: string | null; imageUrl: string | null; sentAt: string }[];
  status: ReportStatus; createdAt: string; reporter: AdminUser; target: AdminUser;
}

// ---------- 관리자: 통계 ----------
export interface NameCount { name: string; count: number; }
export interface StatsSummary {
  generatedAt: string;
  users: { total: number; newToday: number; newThisWeek: number; suspended: number };
  posts: {
    total: number; newToday: number; byStatus: Record<PostStatus, number>; byCategory: Record<Category, number>;
    /** 모집이 끝난 공구 중 모집 성공 비율 0~1 (끝난 공구가 없으면 null) */
    recruitSuccessRate: number | null; avgParticipants: number | null;
  };
  points: { chargedToday: number; chargedTotal: number; paidTotal: number; refundedTotal: number; settledTotal: number; heldNow: number };
  reports: { pending: number; total: number; openInquiries: number };
  topUniversities: NameCount[];
  topDongs: NameCount[];
}
export interface DailyStat {
  date: string; newUsers: number; newPosts: number; newParticipations: number;
  settledPosts: number; cancelledPosts: number; chargeAmount: number;
}

// ---------- 관리자: 이용자 ----------
export interface AdminUserItem extends AdminUser {
  universityName: string | null; dongName: string | null; ratingAvg: number | null; tradeCount: number; createdAt: string;
}
export interface AdminUserDetail {
  user: AdminUserItem; overdueCount: number; availablePoint: number; heldPoint: number;
  hostedPostCount: number; joinedPostCount: number;
  reportsReceived: number; pendingReportsReceived: number; reportsMade: number;
  recentParticipations: {
    postId: number; title: string; postStatus: PostStatus; role: ParticipationRole; units: number;
    joinedAt: string; leftAt: string | null;
  }[];
  recentReports: { reportId: number; reason: ReportReason; status: ReportStatus; reporterNickname: string; createdAt: string }[];
}

// ---------- 관리자: 공구·수령 문의 ----------
export type InquiryType = 'NOT_RECEIVED' | 'SHORT_QUANTITY' | 'WRONG_OR_DAMAGED' | 'ETC';
export type DesiredResolution = 'REDELIVER' | 'PARTIAL_REFUND' | 'FULL_REFUND';
export type InquiryStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type InquiryResolution = 'REDELIVER' | 'PARTIAL_REFUND' | 'FULL_REFUND' | 'REJECTED';
export interface UserRef { userId: number; nickname: string; email: string; status: UserStatus; }
export interface AdminPostItem {
  postId: number; title: string; category: Category; status: PostStatus; host: UserRef; dongName: string | null;
  filledUnits: number; totalUnits: number; participantCount: number; totalPrice: number;
  openInquiryCount: number; deadlineAt: string; createdAt: string;
}
export interface AdminInquiry {
  inquiryId: number; postId: number; postTitle: string; user: UserRef; units: number; type: InquiryType;
  receivedUnits: number | null; desiredResolution: DesiredResolution; content: string; imageUrls: string[];
  status: InquiryStatus; resolution: InquiryResolution | null; refundAmount: number | null; adminMemo: string | null;
  createdAt: string; resolvedAt: string | null;
}
export interface AdminParticipantRow {
  user: UserRef; role: ParticipationRole; units: number; paidPoint: number; paymentStatus: PaymentStatus;
  receiptStatus: ReceiptStatus; placeAgreed: boolean; joinedAt: string; receivedAt: string | null;
  leftAt: string | null; leaveReason: LeaveReason | null;
}
export interface AdminPostDetail {
  postId: number; title: string; content: string; productName: string; productLink: string | null; category: Category;
  status: PostStatus; host: UserRef; dongName: string | null; distributionPlaceName: string | null;
  totalUnits: number; filledUnits: number; unitPrice: number; totalPrice: number; viewCount: number; imageUrls: string[];
  timeline: {
    createdAt: string; deadlineAt: string; recruitedAt: string | null; orderedAt: string | null; shippedAt: string | null;
    distributedAt: string | null; settledAt: string | null; cancelledAt: string | null;
  };
  order: {
    courier: string | null; trackingNumber: string | null; registeredAt: string; distributeAt: string | null;
    distributePlace: string | null; receiptImageUrls: string[];
  } | null;
  participants: AdminParticipantRow[];
  inquiries: AdminInquiry[];
}
export interface ResolveResult { postId: number; postStatus: PostStatus; receiptStatus: ReceiptStatus; refundedPoint: number; }
