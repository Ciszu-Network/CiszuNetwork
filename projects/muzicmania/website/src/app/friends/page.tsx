import { redirect } from 'next/navigation';

/** La página de amigos pasa a ser "Social" (amigos + seguidores + bloqueados). */
export default function FriendsRedirect() {
  redirect('/social');
}
