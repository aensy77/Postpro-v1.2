import React, { useEffect, useRef, useState } from 'react';
import { THEME_PLUGINS } from '../data/defaults';
import type { OverlaySnapshotPayload } from '../utils/externalQuickWindow';
import {
  fetchOverlaySnapshotFromBackend,
  MINI_OVERLAY_CHANNEL,
  sendOverlayCommandToBackend,
} from '../utils/externalQuickWindow';
import { applyThemeToDocument } from '../utils/themeEngine';
import { playClickSound } from '../utils/themeSounds';
import { ExternalQuickWindowBody } from './ExternalQuickWindow';

export const StandaloneMiniOverlayApp: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OverlaySnapshotPayload | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [collapsed, setCollapsed] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isDimmed, setIsDimmed] = useState(false);
  const [lastActivityAt, setLastActivityAt] = useState(() => Date.now());
  const [localToast, setLocalToast] = useState<string | null>(null);
  const initializedCollapseRef = useRef(false);

  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';

    let active = true;
    const pull = async () => {
      const data = await fetchOverlaySnapshotFromBackend();
      if (!active || !data) return;
      setSnapshot(data);
      setSelectedDocId((prev) => prev || data.activeDocId);
      if (!initializedCollapseRef.current) {
        initializedCollapseRef.current = true;
        setCollapsed(data.config.startCollapsed);
      }
      applyThemeToDocument(data.theme || THEME_PLUGINS[0]);
    };

    void pull();
    const pollId = window.setInterval(pull, 850);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(MINI_OVERLAY_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev.data && typeof ev.data === 'object' && ev.data.docs) {
          const next = ev.data as OverlaySnapshotPayload;
          setSnapshot(next);
          applyThemeToDocument(next.theme || THEME_PLUGINS[0]);
        }
      };
    }

    return () => {
      active = false;
      window.clearInterval(pollId);
      bc?.close();
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.activeDocId) {
      setSelectedDocId((prev) =>
        snapshot.docs.some((d) => d.docId === prev) ? prev : snapshot.activeDocId
      );
    }
  }, [snapshot?.activeDocId, snapshot?.docs]);

  // 2-minute compact auto-opacity timer
  useEffect(() => {
    if (!snapshot || !collapsed || isHovered) {
      setIsDimmed(false);
      return;
    }
    const delayMs = Math.max(10, snapshot.config.autoDimDelaySec || 120) * 1000;
    const elapsed = Date.now() - lastActivityAt;
    const remaining = Math.max(0, delayMs - elapsed);
    const id = window.setTimeout(() => {
      setIsDimmed(true);
    }, remaining);
    return () => window.clearTimeout(id);
  }, [snapshot?.config.autoDimDelaySec, collapsed, isHovered, lastActivityAt, snapshot]);

  const showStatus = (msg: string) => {
    setLocalToast(msg);
    window.setTimeout(() => {
      setLocalToast((cur) => (cur === msg ? null : cur));
    }, 1800);
  };

  if (!snapshot) {
    return null;
  }

  const startNativeWindowDrag = (
    e: React.PointerEvent<HTMLElement>,
    toggleOnClick: boolean
  ) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-eqw-no-drag="true"], button, select, input')) return;

    e.preventDefault();
    const startX = e.screenX;
    const startY = e.screenY;
    let lastX = startX;
    let lastY = startY;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.screenX - lastX;
      const dy = ev.screenY - lastY;
      if (Math.hypot(ev.screenX - startX, ev.screenY - startY) > 4) {
        moved = true;
      }
      if (moved && (dx !== 0 || dy !== 0)) {
        lastX = ev.screenX;
        lastY = ev.screenY;
        void fetch('/api/mini-overlay/move', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dx, dy }),
        }).catch(() => {});
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLastActivityAt(Date.now());
      setIsDimmed(false);
      if (!moved && toggleOnClick) {
        playClickSound(snapshot.theme, snapshot.soundsMuted);
        const nextCollapsed = !collapsed;
        setCollapsed(nextCollapsed);
        void sendOverlayCommandToBackend({
          type: nextCollapsed ? 'collapse' : 'expand',
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="w-screen h-screen bg-transparent flex items-start justify-start p-1.5 overflow-hidden relative">
      <ExternalQuickWindowBody
        docs={snapshot.docs}
        selectedDocId={selectedDocId}
        onSelectDoc={(docId) => {
          setSelectedDocId(docId);
          void sendOverlayCommandToBackend({ type: 'select-doc', payload: { docId } });
        }}
        theme={snapshot.theme}
        soundsMuted={snapshot.soundsMuted}
        config={snapshot.config}
        collapsed={collapsed}
        isDimmed={isDimmed}
        standaloneElectron
        onToggleCollapse={() => {
          setLastActivityAt(Date.now());
          setIsDimmed(false);
          const nextCollapsed = !collapsed;
          setCollapsed(nextCollapsed);
          void sendOverlayCommandToBackend({
            type: nextCollapsed ? 'collapse' : 'expand',
          });
        }}
        onToggleAlwaysOnTop={() => {
          const next = !snapshot.config.alwaysOnTop;
          setSnapshot((prev) =>
            prev ? { ...prev, config: { ...prev.config, alwaysOnTop: next } } : prev
          );
          void sendOverlayCommandToBackend({
            type: 'set-config',
            payload: { alwaysOnTop: next },
          });
        }}
        onCloseManual={() => {
          void sendOverlayCommandToBackend({ type: 'close-manual' });
        }}
        onDragPointerDown={(e) => startNativeWindowDrag(e, false)}
        onCompactPointerDown={(e) => startNativeWindowDrag(e, true)}
        onUserActivity={() => {
          setLastActivityAt(Date.now());
          setIsDimmed(false);
        }}
        onHoverChange={setIsHovered}
        onFeedbackToast={(msg) => showStatus(msg)}
      />
      {localToast && !collapsed && (
        <div
          style={{
            backgroundColor: snapshot.theme.vars['--bg-void'] || '#0b0e14',
            borderColor: snapshot.theme.vars['--accent-green'] || '#00ff9d',
            color: snapshot.theme.vars['--accent-green'] || '#00ff9d',
          }}
          className="fixed bottom-2 left-3 right-3 px-2.5 py-1 rounded-lg border text-[10px] font-mono text-center shadow-lg pointer-events-none"
        >
          {localToast}
        </div>
      )}
    </div>
  );
};
