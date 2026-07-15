export const productConfig = {
  projectName: 'link-reminder',
  appDisplayName: '링크 저장함',
  pushSenderName: '링크 저장함',
  emailSenderName: '링크 저장함',
  appStoreDisplayName: '링크 저장함',
  deepLinkScheme: 'linkreminder',
  domain: 'link-reminder.local',
  logoPath: './assets/icon.png',
  iconPath: './assets/icon.png',
} as const;

export type ProductConfig = typeof productConfig;
