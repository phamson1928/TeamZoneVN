export type UserRole = 'ADMIN' | 'USER';
export type UserStatus = 'ACTIVE' | 'BANNED';
export type ZoneStatus = 'OPEN' | 'FULL';
export type Platform = 'PC' | 'CONSOLE' | 'MOBILE';
export type JoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ZoneInviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type FriendStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type ContactMethodType = 'DISCORD' | 'INGAME' | 'OTHER';
export type ReportTargetType = 'USER' | 'ZONE' | 'GROUP';
export type GroupMemberRole = 'LEADER' | 'MEMBER';
export type ReputationTag =
  | 'ACCURATE_RANK'
  | 'GOOD_COMMUNICATION'
  | 'PUNCTUAL'
  | 'FRIENDLY'
  | 'CARRY';

export type NotificationType =
  | 'JOIN_REQUEST'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED'
  | 'GROUP_FORMED'
  | 'NEW_MESSAGE'
  | 'MEMBER_LEFT'
  | 'FRIEND_REQUEST'
  | 'FRIEND_ACCEPTED'
  | 'ZONE_INVITE'
  | 'QUICK_MATCH_FOUND'
  | 'REPORT_RESOLVED'
  | 'ACCOUNT_WARNED'
  | 'ACCOUNT_BANNED';

export interface UserProfile {
  userId?: string;
  bio: string | null;
  playStyle: string | null;
  timezone: string | null;
  contactInfo?: string | null;
  lastActiveAt: string | null;
}

export interface User {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  warnCount?: number;
  tempBannedUntil?: string | null;
  likesReceived?: number;
  createdAt?: string;
  profile?: UserProfile | null;
}

export interface PublicUserProfile {
  id: string;
  username: string;
  avatarUrl: string | null;
  profile?: {
    bio: string | null;
    playStyle: string | null;
    timezone: string | null;
    lastActiveAt: string | null;
  } | null;
  likeCount: number;
  isLikedByMe: boolean;
  friendshipRelation:
    | 'NONE'
    | 'FRIENDS'
    | 'PENDING_SENT'
    | 'PENDING_RECEIVED';
  pendingFriendshipId: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface Game {
  id: string;
  name: string;
  iconUrl: string | null;
  bannerUrl: string | null;
  isActive: boolean;
  platforms: Platform[];
  availableRanks: string[];
  availableRoles: string[];
}

export interface UserGameProfile {
  id: string;
  userId: string;
  gameId: string;
  ingameName: string | null;
  rank: string | null;
  roles: string[];
  proofImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  game: {
    id: string;
    name: string;
    iconUrl: string | null;
    bannerUrl?: string | null;
    availableRanks?: string[];
    availableRoles?: string[];
  };
}

export interface Tag {
  id: string;
  name: string;
}

export interface ZoneTagItem {
  zoneId?: string;
  tagId?: string;
  tag: Tag;
}

export interface ZoneContact {
  type: ContactMethodType;
  value: string;
}

export interface OwnerGameProfileBrief {
  gameId: string;
  ingameName: string | null;
  rank: string | null;
  roles: string[];
  proofImageUrl: string | null;
}

export interface Zone {
  id: string;
  gameId: string;
  ownerId: string;
  title: string;
  description: string;
  requiredPlayers: number;
  targetRank: string | null;
  neededRoles: string[];
  status: ZoneStatus;
  autoApprove: boolean;
  contactInfo: string | null;
  createdAt: string;
  owner?: {
    id: string;
    username: string;
    avatarUrl: string | null;
    gameProfiles?: OwnerGameProfileBrief[];
  };
  game: {
    id: string;
    name: string;
    iconUrl?: string | null;
    bannerUrl?: string | null;
  };
  tags?: ZoneTagItem[];
  contacts?: ZoneContact[];
  group?: {
    id?: string;
    members?: Array<{
      id?: string;
      userId: string;
      role: GroupMemberRole;
      user: {
        id: string;
        username: string;
        avatarUrl: string | null;
      };
    }>;
    _count?: {
      members: number;
    };
  } | null;
  joinRequests?: Array<{
    id: string;
    userId: string;
    status: JoinRequestStatus;
    user?: {
      id: string;
      username: string;
      avatarUrl: string | null;
    };
  }>;
  _count?: {
    joinRequests: number;
  };
}

export interface ZoneJoinRequest {
  id: string;
  zoneId: string;
  userId: string;
  status: JoinRequestStatus;
  createdAt: string;
  user?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  zone?: Zone;
}

export interface ZoneInvite {
  id: string;
  zoneId: string;
  inviterId: string;
  inviteeId: string;
  status: ZoneInviteStatus;
  createdAt: string;
  zone: {
    id: string;
    title: string;
    status: ZoneStatus;
    game: {
      id: string;
      name: string;
      iconUrl: string | null;
      bannerUrl?: string | null;
    };
  };
  inviter: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface GroupMember {
  groupId: string;
  userId: string;
  role: GroupMemberRole;
  joinedAt: string;
  user: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface Group {
  id: string;
  zoneId: string;
  leaderId: string;
  gameId: string;
  isActive: boolean;
  createdAt: string;
  zone: {
    id: string;
    title: string;
    description?: string;
    status: ZoneStatus;
  };
  game: {
    id: string;
    name: string;
    iconUrl: string | null;
    bannerUrl?: string | null;
  };
  leader: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  members?: GroupMember[];
  _count?: {
    members: number;
  };
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  data: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
  meta: {
    page: number;
    limit: number;
  };
}

export interface UserReputation {
  userId: string;
  totalReviews: number;
  totalTags: number;
  tagCounts: Record<ReputationTag, number>;
}

export interface MyGroupReviewsResponse {
  groupId: string;
  reviewedUserIds: string[];
  reviews: Array<{
    id: string;
    targetUserId: string;
    tags: ReputationTag[];
    createdAt: string;
  }>;
}

export interface ReputationLeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  reputationScore: number;
}

export interface LikesLeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  likeCount: number;
}

export interface Friendship {
  id: string;
  senderId: string;
  receiverId: string;
  status: FriendStatus;
  createdAt: string;
  sender?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  receiver?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface BlockedUserItem {
  id: string;
  blockedId: string;
  createdAt: string;
  blocked: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface QuickMatchStatus {
  inQueue: boolean;
  queueCount: number;
  entry: {
    id: string;
    userId: string;
    gameId: string;
    requiredPlayers: number;
    rank: string | null;
    role: string | null;
    createdAt: string;
    game?: {
      id: string;
      name: string;
      iconUrl: string | null;
    };
  } | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
