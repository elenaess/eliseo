export type RootStackParamList = {
  Login: undefined;

  VerifyEmail: undefined;

  PasswordReset:
    | {
        authenticated?: boolean;
      }
    | undefined;

  Main: undefined;
  PublicProfile: {uid: string};
  Library: undefined;

  Server: {
    serverId: string;
  };

  Thread: {postId:string;comments?:boolean};
  Chat: {
    conversationId: string;
    name: string;
    otherUid?: string;
    serverId?: string;
    channelId?: string;
  };

  Call: {
    roomId?: string;
    title?: string;

    contextType?:
      | 'dm'
      | 'server';

    conversationId?: string;
    serverId?: string;
    channelId?: string;

    startWithVideo?: boolean;
  };

  Finance: undefined;

  Appearance: undefined;

  Notifications: undefined;

  Settings: undefined;

  Language: undefined;

  Integrations: undefined;

  FileViewer: import('../recovered/v36/fileViewer').FileViewerParams;

  BookReader: {
    title: string;
    bookKey: string;
    url: string;
    format: 'pdf' | 'epub';
    book: import('../services/library').LibraryBook;
  };
};

export type MainTabParamList = {
  Feed: {published?:number} | undefined;

  Communities: undefined;

  Messages: undefined;

  Nano: undefined;
  Compose: undefined;

  Profile: undefined;
};
