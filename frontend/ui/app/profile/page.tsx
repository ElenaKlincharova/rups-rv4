import type { Metadata } from 'next';
import ProfilePage from '../ProfilePage';
import { gameText } from '../gameText';

export const metadata: Metadata = { title: gameText.profilePage.title };

export default function ProfileRoute() {
  return <ProfilePage />;
}
