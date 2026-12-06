export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'BANNED';
export type ZoneStatus = 'OPEN' | 'FULL';
export type Platform = 'PC' | 'CONSOLE' | 'MOBILE';
export type ContactMethodType = 'DISCORD' | 'INGAME' | 'OTHER';

export interface User {
  id: string;
  email: string;
  username: string;
  avatarUrl?: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  profile?: UserProfile | null;
  /** Số tim nhận được (từ GET /users/me khi có) */
  likesReceived?: number;
}

export interface UserProfile {
  bio?: string | null;
  playStyle?: string | null;
  timezone?: string | null;
  contactInfo?: string | null;
  lastActiveAt?: string | null;
}

export interface Game {
  id: string;
  name: string;
  iconUrl: string;
  bannerUrl: string;
  isActive: boolean;
  platforms: Platform[];
  availableRanks?: string[];
  availableRoles?: string[];
  createdAt: string;
  _count?: {
    zones: number;
    groups: number;
  };
}

export interface UserGameProfile {
  id: string;
  userId: string;
  gameId: string;
  ingameName?: string | null;
  rank?: string | null;
  roles?: string[];
  proofImageUrl?: string | null;
  updatedAt?: string;
  game: {
    id?: string;
    name: string;
    iconUrl: string;
    bannerUrl?: string;
    availableRanks?: string[];
    availableRoles?: string[];
  };
}

export interface ZoneOwnerGameProfile {
  gameId: string;
  ingameName?: string | null;
  rank?: string | null;
  roles?: string[];
  proofImageUrl?: string | null;
}

export interface Zone {
  id: string;
  gameId: string;
  ownerId: string;
  title: string;
  description: string;
  contactInfo?: string | null;
  requiredPlayers: number;
  targetRank?: string | null;
  neededRoles?: string[];
  status: ZoneStatus;
  createdAt: string;
  tags: ZoneTagRelation[];
  contacts: Contact[];
  owner: {
    id: string;
    username: string;
    avatarUrl?: string | null;
    gameProfiles?: ZoneOwnerGameProfile[];
  };
  game?: Game;
  group?: {
    id: string;
    leaderId: string;
    _count: {
      members: number;
    };
    members?: GroupMember[];
  };
  joinRequests?: { status: string }[];
  _count?: {
    joinRequests: number;
  };
}

export interface Tag {
  id: string;
  name: string;
}

export interface ZoneTagRelation {
  zoneId: string;
  tagId: string;
  tag: Tag;
}

export interface Contact {
  id: string;
  type: ContactMethodType;
  value: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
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

export type GroupMemberRole = 'LEADER' | 'MEMBER';

export interface GroupMember {
  groupId: string;
  userId: string;
  role: GroupMemberRole;
  joinedAt: string;
  user: {
    id: string;
    username: string;
    avatarUrl?: string | null;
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
    iconUrl: string;
  };
  leader: {
    id: string;
    username: string;
    avatarUrl?: string | null;
  };
  members?: GroupMember[];
  _count?: {
    members: number;
  };
}

export interface Message {
  id: string;
  groupId: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    avatarUrl?: string | null;
  };
}

export type NotificationType = 'JOIN_REQUEST' | 'REQUEST_APPROVED' | 'REQUEST_REJECTED' | 'GROUP_FORMED' | 'MEMBER_LEFT' | 'FRIEND_REQUEST' | 'FRIEND_ACCEPTED' | 'ZONE_INVITE' | 'QUICK_MATCH_FOUND';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  data?: any;
  isRead: boolean;
  createdAt: string;
}

export type FriendshipStatus = 'PENDING' | 'ACCEPTED';

export interface Friendship {
  id: string;
  senderId: string;
  receiverId: string;
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
  sender?: User;
  receiver?: User;
}

export type ZoneInviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface ZoneInvite {
  id: string;
  zoneId: string;
  inviterId: string;
  inviteeId: string;
  status: ZoneInviteStatus;
  createdAt: string;
  updatedAt: string;
  inviter?: User;
  invitee?: User;
  zone?: Zone;
}

export type FriendshipRelation =
  | 'NONE'
  | 'FRIENDS'
  | 'PENDING_SENT'
  | 'PENDING_RECEIVED';

export interface UserPublicProfile extends User {
  likeCount: number;
  isLikedByMe: boolean;
  friendshipRelation: FriendshipRelation;
  pendingFriendshipId: string | null;
}

export interface LeaderboardUser {
  rank: number;
  userId: string;
  username: string;
  avatarUrl?: string | null;
  likeCount: number;
  gameProfile?: UserGameProfile;
}

export type ReputationTag =
  | 'ACCURATE_RANK'
  | 'GOOD_COMMUNICATION'
  | 'PUNCTUAL'
  | 'FRIENDLY'
  | 'CARRY';

export interface UserReputation {
  userId: string;
  totalReviews: number;
  totalTags: number;
  tagCounts: Record<ReputationTag, number>;
}

export interface ReputationLeaderboardUser {
  rank: number;
  userId: string;
  username: string;
  avatarUrl?: string | null;
  reputationScore: number;
}

export interface QuickMatchStatus {
  inQueue: boolean;
  queueCount: number;
  entry: {
    id: string;
    gameId: string;
    requiredPlayers: number;
    rank?: string | null;
    role?: string | null;
    createdAt: string;
    game?: {
      id: string;
      name: string;
      iconUrl?: string | null;
    };
  } | null;
}
