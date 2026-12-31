'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Star,
  QrCode,
  Download,
  Copy,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Trash2,
  MessageSquareHeart,
  ShoppingBag,
  Search,
  Smartphone,
  Globe,
  MessageCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface FeedbackItem {
  _id: string;
  guestName: string;
  phone?: string;
  rating: number;
  category: string;
  comment: string;
  status: 'new' | 'reviewed';
  reviewedBy?: string;
  createdAt: string;
}

const FEEDBACK_PUBLIC_URL = 'https://www.360degreeglobalestate.org/feedback';
const SCAN_ORDER_PUBLIC_URL = 'https://www.360degreeglobalestate.org/scan-order';
const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.three60live.app&pcampaignid=web_share';

export default function AdminFeedbackAndQrPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    avgRating: 0,
    fiveStarCount: 0,
    newCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [orderLinks, setOrderLinks] = useState({
    feedbackUrl: FEEDBACK_PUBLIC_URL,
    scanOrderUrl: SCAN_ORDER_PUBLIC_URL,
    playStoreUrl: PLAY_STORE_URL,
    whatsappUrl: '',
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const [fbRes, linksRes] = await Promise.all([
        apiRequest('/api/feedback'),
        apiRequest('/api/feedback/order-links').catch(() => null),
      ]);
      setItems(Array.isArray(fbRes?.items) ? fbRes.items : []);
      if (fbRes?.stats) setStats(fbRes.stats);
      if (linksRes) {
        setOrderLinks((prev) => ({
          ...prev,
          feedbackUrl: linksRes.feedbackUrl || prev.feedbackUrl,
          scanOrderUrl: linksRes.scanOrderUrl || prev.scanOrderUrl,
          playStoreUrl: linksRes.playStoreUrl || prev.playStoreUrl,
          whatsappUrl: linksRes.whatsappUrl || prev.whatsappUrl,
        }));
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load feedback');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const feedbackQrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(
    orderLinks.feedbackUrl,
  )}`;
  const scanOrderQrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(
    orderLinks.scanOrderUrl,
  )}`;

  const handleDownloadQr = async (src: string, filename: string) => {
    try {
      const resp = await fetch(src);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
    } catch {
      window.open(src, '_blank');
    }
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => showToast(`${label} copied!`));
  };

  const handleToggleReviewed = async (item: FeedbackItem) => {
    setBusyId(item._id);
    const nextStatus = item.status === 'reviewed' ? 'new' : 'reviewed';
    try {
      await apiRequest(`/api/feedback/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setItems((prev) =>
        prev.map((x) => (x._id === item._id ? { ...x, status: nextStatus } : x)),
      );
      showToast(nextStatus === 'reviewed' ? 'Marked as reviewed' : 'Marked as new');
    } catch (err: any) {
      showToast(err?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: FeedbackItem) => {
    setBusyId(item._id);
    try {
      await apiRequest(`/api/feedback/${item._id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((x) => x._id !== item._id));
      showToast('Review deleted');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    return items.filter((f) => {
      if (ratingFilter > 0 && Number(f.rating) !== ratingFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${f.guestName} ${f.phone || ''} ${f.category} ${f.comment}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, ratingFilter, search]);

  return (
    <div style={{ padding: '24px 28px', maxWidth: 1320, margin: '0 auto', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            right: 24,
            zIndex: 9999,
            background: '#0F172A',
            color: '#FFF',
            padding: '10px 16px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 700,
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 10 }}>
            <QrCode size={26} color="#FF7F50" /> Guest Feedback &amp; Flyer QR Hub
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748B' }}>
            Screenshot or download both flyer-ready QR codes below and view all live guest reviews.
          </p>
        </div>
        <button
          onClick={loadFeedback}
          disabled={loading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 16px',
            borderRadius: 12,
            border: '1px solid #E2E8F0',
            background: '#FFF',
            color: '#0F172A',
            fontWeight: 700,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* ─── TWO FLYER-READY QR CODE CARDS ─── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 20,
          marginBottom: 28,
        }}
      >
        {/* QR 1: Scan to Leave Feedback */}
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid #E2E8F0',
            padding: 24,
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 999,
              background: '#FFF7ED',
              color: '#EA580C',
              fontSize: 11,
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              marginBottom: 10,
            }}
          >
            <MessageSquareHeart size={14} /> Flyer QR #1 · Guest Reviews
          </div>
          <h2 style={{ margin: '0 0 4px', fontSize: 19, fontWeight: 900, color: '#0F172A' }}>
            Scan to Leave Feedback
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#64748B', maxWidth: 320 }}>
            Guests scan this QR to rate their stay, food, or service and leave a review directly for Management.
          </p>

          {/* Screenshot-ready poster box */}
          <div
            style={{
              background: '#FFFFFF',
              border: '3px solid #FF7F50',
              borderRadius: 20,
              padding: 16,
              boxShadow: '0 8px 24px rgba(255, 127, 80, 0.14)',
              marginBottom: 16,
            }}
          >
            <img
              src={feedbackQrSrc}
              alt="Feedback QR Code"
              style={{ width: 210, height: 210, display: 'block', borderRadius: 10 }}
            />
            <div style={{ marginTop: 10, fontWeight: 900, fontSize: 13, color: '#0F172A', letterSpacing: 0.5 }}>
              SCAN FOR FEEDBACK &amp; REVIEW
            </div>
            <div style={{ fontSize: 11, color: '#FF7F50', fontWeight: 700, marginTop: 2 }}>
              360 Degree Global Estate Ltd.
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <button
              onClick={() => handleDownloadQr(feedbackQrSrc, '360-feedback-qr.png')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#FF7F50',
                color: '#FFF',
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <Download size={14} /> Download QR PNG
            </button>
            <button
              onClick={() => handleCopy(orderLinks.feedbackUrl, 'Feedback URL')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#F1F5F9',
                color: '#0F172A',
                border: '1px solid #E2E8F0',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <Copy size={14} /> Copy Link
            </button>
            <a
              href={orderLinks.feedbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#F8FAFC',
                color: '#334155',
                border: '1px solid #E2E8F0',
                fontWeight: 700,
                fontSize: 12,
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={14} /> Preview
            </a>
          </div>
        </div>

        {/* QR 2: Scan to Order (WhatsApp Bot, Web, Android App) */}
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid #E2E8F0',
            padding: 24,
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 999,
              background: '#ECFDF5',
              color: '#059669',
              fontSize: 11,
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              marginBottom: 10,
            }}
          >
            <ShoppingBag size={14} /> Flyer QR #2 · Instant Ordering
          </div>
          <h2 style={{ margin: '0 0 4px', fontSize: 19, fontWeight: 900, color: '#0F172A' }}>
            Scan to Order (3 Fast Ways)
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#64748B', maxWidth: 340 }}>
            Opens a smart menu where guests choose their fastest way: WhatsApp Bot &amp; Pay Immediately, Web, or Android App.
          </p>

          {/* Screenshot-ready poster box */}
          <div
            style={{
              background: '#FFFFFF',
              border: '3px solid #059669',
              borderRadius: 20,
              padding: 16,
              boxShadow: '0 8px 24px rgba(5, 150, 105, 0.14)',
              marginBottom: 14,
            }}
          >
            <img
              src={scanOrderQrSrc}
              alt="Scan to Order QR Code"
              style={{ width: 210, height: 210, display: 'block', borderRadius: 10 }}
            />
            <div style={{ marginTop: 10, fontWeight: 900, fontSize: 13, color: '#0F172A', letterSpacing: 0.5 }}>
              SCAN TO ORDER INSTANTLY
            </div>
            <div style={{ fontSize: 11, color: '#059669', fontWeight: 700, marginTop: 2 }}>
              WhatsApp Bot • Web • Android App
            </div>
          </div>

          {/* 3 destinations summary pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '4px 9px', borderRadius: 8, background: '#ECFDF5', color: '#047857' }}>
              <MessageCircle size={12} /> WhatsApp Bot
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '4px 9px', borderRadius: 8, background: '#FFF7ED', color: '#C2410C' }}>
              <Globe size={12} /> 360 Web
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '4px 9px', borderRadius: 8, background: '#F0F9FF', color: '#0369A1' }}>
              <Smartphone size={12} /> Play Store (Android)
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <button
              onClick={() => handleDownloadQr(scanOrderQrSrc, '360-scan-to-order-qr.png')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#059669',
                color: '#FFF',
                border: 'none',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <Download size={14} /> Download QR PNG
            </button>
            <button
              onClick={() => handleCopy(orderLinks.scanOrderUrl, 'Scan-to-Order URL')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#F1F5F9',
                color: '#0F172A',
                border: '1px solid #E2E8F0',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <Copy size={14} /> Copy Link
            </button>
            <a
              href={orderLinks.scanOrderUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 10,
                background: '#F8FAFC',
                color: '#334155',
                border: '1px solid #E2E8F0',
                fontWeight: 700,
                fontSize: 12,
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={14} /> Preview
            </a>
          </div>
        </div>
      </div>

      {/* ─── KPI STRIP ─── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 20,
        }}
      >
        {[
          { label: 'Total Reviews', value: stats.total, color: '#0F172A' },
          { label: 'Average Rating', value: `${stats.avgRating || 0} ★`, color: '#D97706' },
          { label: '5-Star Reviews', value: stats.fiveStarCount, color: '#059669' },
          { label: 'Unread / New', value: stats.newCount, color: '#EA580C' },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: '#FFF',
              borderRadius: 16,
              border: '1px solid #E2E8F0',
              padding: '16px 18px',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
              {k.label}
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: k.color, marginTop: 4 }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* ─── SUBMITTED GUEST FEEDBACK LIST ─── */}
      <div
        style={{
          background: '#FFF',
          borderRadius: 20,
          border: '1px solid #E2E8F0',
          padding: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#0F172A' }}>
            Guest Reviews &amp; Feedback ({filtered.length})
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: 10, top: 10 }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest or comment..."
                style={{
                  padding: '8px 12px 8px 30px',
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                  fontSize: 12.5,
                  outline: 'none',
                  minWidth: 200,
                }}
              />
            </div>
            {[0, 5, 4, 3, 2, 1].map((r) => (
              <button
                key={r}
                onClick={() => setRatingFilter(r)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 9,
                  border: '1px solid #E2E8F0',
                  background: ratingFilter === r ? '#0F172A' : '#F8FAFC',
                  color: ratingFilter === r ? '#FFF' : '#475569',
                  fontWeight: 700,
                  fontSize: 11.5,
                  cursor: 'pointer',
                }}
              >
                {r === 0 ? 'All' : `${r} ★`}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
            Loading guest feedback...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
            No feedback reviews yet. Share the Feedback QR code above on your flyers to start receiving guest reviews!
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {filtered.map((f) => (
              <div
                key={f._id}
                style={{
                  border: f.status === 'new' ? '1px solid #FED7AA' : '1px solid #E2E8F0',
                  background: f.status === 'new' ? '#FFFBF5' : '#FFFFFF',
                  borderRadius: 16,
                  padding: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: 14, color: '#0F172A' }}>
                      {f.guestName || 'Anonymous Guest'}
                    </span>
                    {f.phone && (
                      <span style={{ fontSize: 12, color: '#64748B' }}>• {f.phone}</span>
                    )}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: '#F1F5F9',
                        color: '#334155',
                      }}
                    >
                      {f.category}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: f.status === 'reviewed' ? '#DCFCE7' : '#FFEDD5',
                        color: f.status === 'reviewed' ? '#166534' : '#C2410C',
                        textTransform: 'uppercase',
                      }}
                    >
                      {f.status === 'reviewed' ? 'Reviewed' : 'New'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginBottom: 8 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={15}
                        color={n <= f.rating ? '#F59E0B' : '#CBD5E1'}
                        fill={n <= f.rating ? '#F59E0B' : 'none'}
                      />
                    ))}
                    <span style={{ fontSize: 11, color: '#94A3B8', marginLeft: 8 }}>
                      {new Date(f.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p style={{ margin: 0, fontSize: 13.5, color: '#1E293B', lineHeight: 1.55 }}>
                    {f.comment}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    disabled={busyId === f._id}
                    onClick={() => handleToggleReviewed(f)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '7px 12px',
                      borderRadius: 10,
                      border: '1px solid #CBD5E1',
                      background: f.status === 'reviewed' ? '#F8FAFC' : '#ECFDF5',
                      color: f.status === 'reviewed' ? '#475569' : '#047857',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <CheckCircle2 size={14} />
                    {f.status === 'reviewed' ? 'Mark New' : 'Mark Reviewed'}
                  </button>
                  <button
                    disabled={busyId === f._id}
                    onClick={() => handleDelete(f)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 8,
                      borderRadius: 10,
                      border: '1px solid #FECACA',
                      background: '#FEF2F2',
                      color: '#DC2626',
                      cursor: 'pointer',
                    }}
                    title="Delete review"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
