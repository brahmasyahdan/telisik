import { Avatar as HeroUiAvatar } from '@heroui/react';
import { User } from 'lucide-react';
import Avatar from 'boring-avatars';

type Props = {
  size: number;
  username: string | undefined | null;
  /** URL absolut dari API (`avatar_url`) */
  avatarUrl?: string | undefined | null;
};

export default function UserAvatar({ size, username, avatarUrl }: Props) {
  if (username) {
    if (avatarUrl) {
      return <HeroUiAvatar style={{ width: size, height: size }} src={avatarUrl} />;
    } else {
      return (
        <Avatar
          size={size}
          name={username}
          variant="beam"
          colors={['#0A0310', '#49007E', '#FF005B', '#FF7D10', '#FFB238']}
        />
      );
    }
  } else {
    return <User size={size} />;
  }
}
