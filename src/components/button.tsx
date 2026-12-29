import Link from 'next/link';

/** default = white with a border, primary = the main colour, secondary = bright blue, to open a record, danger = red, text = words only, for small helpers outside tables */
export type ButtonTheme = 'default' | 'primary' | 'secondary' | 'danger' | 'text';
type Look = { theme?: ButtonTheme; size?: 'sm' | 'md' };
type Props = Look & (({ href: string } & Omit<React.ComponentProps<typeof Link>, 'href'>) | ({ href?: undefined } & React.ComponentProps<'button'>));

/** Every button in the app: <Button theme="primary">บันทึก</Button>. With `href` it is a link that looks the same. */
export function Button({ theme = 'default', size = 'md', className, ...props }: Props) {
  const cls = ['bt', theme !== 'default' && theme, size === 'sm' && 'sm', className].filter(Boolean).join(' ');
  return props.href === undefined ? <button type="button" {...props} className={cls} /> : <Link {...props} className={cls} />;
}
