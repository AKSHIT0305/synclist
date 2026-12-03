import { initialsOf } from './initials';

export type AvatarProps = { name: string; url?: string | null; size?: number };

export function Avatar({ name, url, size = 40 }: AvatarProps) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  if (url) {
    return <img src={url} alt="" style={style} className="rounded-full object-cover" />;
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="inline-flex items-center justify-center rounded-full bg-accent font-semibold text-on-accent"
    >
      {initialsOf(name)}
    </span>
  );
}
