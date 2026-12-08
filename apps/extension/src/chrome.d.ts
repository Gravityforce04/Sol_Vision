// Minimal Chrome MV3 API type declarations so @cvae/extension builds with zero extra @types packages.
declare namespace chrome {
  namespace runtime {
    function sendMessage(message: unknown, callback?: (response: unknown) => void): void;
    const onMessage: {
      addListener(
        cb: (
          message: unknown,
          sender: { tab?: { id?: number; url?: string } },
          sendResponse: (response?: unknown) => void,
        ) => boolean | void,
      ): void;
    };
  }
  namespace action {
    const onClicked: {
      addListener(cb: (tab: { id?: number; windowId?: number }) => void): void;
    };
  }
  namespace sidePanel {
    function open(options: { windowId?: number; tabId?: number }): Promise<void>;
    function setPanelBehavior(options: { openPanelOnActionClick?: boolean }): Promise<void>;
  }
  namespace storage {
    const local: {
      get(
        keys: string | string[],
        cb: (items: Record<string, unknown>) => void,
      ): void;
      set(items: Record<string, unknown>, cb?: () => void): void;
    };
  }
  namespace tabs {
    function query(
      queryInfo: { active?: boolean; currentWindow?: boolean },
      cb: (tabs: Array<{ id?: number; url?: string; title?: string }>) => void,
    ): void;
  }
}
