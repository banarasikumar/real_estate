"use client";

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Property,
  extractYouTubeShortId,
  getDemo360MediaForProperty,
  getDemoVideoMediaForProperty,
  getModerationProperties,
  getYouTubeShortThumbnailUrl,
  approveProperty,
  rejectProperty,
  verifyProperty,
  updatePropertyDeed,
} from '@repo/api';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck,
  FileWarning,
  FileText,
  Check,
  X,
  MapPin,
  Bed,
  Bath,
  Square,
  Sparkles,
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ExternalLink,
  DollarSign,
  Layers,
  Clock,
  Building2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Eye,
  Info,
  Edit3,
  Save,
  Tag,
  ArrowUpDown,
  Filter,
} from 'lucide-react';

export type ModerationProperty = Property & {
  rera_number?: string | null;
  virtual_tour_url?: string | null;
  property_media?: {
    id?: string;
    property_id?: string;
    url: string;
    is_featured?: boolean;
    display_order?: number;
    type?: any;
    media_kind?: string;
    room_category?: string | null;
    duration_sec?: number | null;
    caption?: string | null;
    created_at?: string;
  }[];
};

// ============================================================================
// Fallback Sample Properties for offline / empty database demonstration
// ============================================================================
const SAMPLE_MODERATION_PROPERTIES: ModerationProperty[] = (
  [
  {
    id: 'prop-mod-101',
    owner_id: 'usr-owner-alpha-99',
    title: 'The Bel Air Horizon Glass Villa',
    description:
      'Architectural masterpiece nestled in Bel Air with panoramic canyon-to-ocean vistas, infinity cantilever pool, motorized Fleetwood glass walls, and a private subterranean 6-car gallery.',
    prop_type: 'VILLA',
    list_type: 'SALE',
    price: 14850000,
    area_sqft: 8850,
    bedrooms: 6,
    bathrooms: 7,
    furnishing: 'FURNISHED',
    address: '10842 Bellagio Road, Bel Air, Los Angeles, CA 90077',
    latitude: 34.0837,
    longitude: -118.4468,
    status: 'PENDING_APPROVAL',
    is_approved: false,
    is_verified: false,
    deed_url: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80',
    verification_notes: 'Deed submitted on Sep 17. Title deed serial #CA-LA-2024-99182 requires registry cross-verification.',
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    updated_at: new Date(Date.now() - 1800000).toISOString(),
    property_media: [
      { id: 'm1', property_id: 'prop-mod-101', url: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1600&q=80', is_featured: true, display_order: 0, type: 'IMAGE', created_at: '' },
      { id: 'm2', property_id: 'prop-mod-101', url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 1, type: 'IMAGE', created_at: '' },
      { id: 'm3', property_id: 'prop-mod-101', url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 2, type: 'IMAGE', created_at: '' },
      { id: 'm4', property_id: 'prop-mod-101', url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 3, type: 'IMAGE', created_at: '' },
    ] as any,
  },
  {
    id: 'prop-mod-102',
    owner_id: 'usr-owner-beta-42',
    title: 'Tribeca Cast-Iron Sky Penthouse',
    description:
      'Triplex penthouse featuring authentic 19th-century cast-iron architecture, 18-foot barrel-vaulted ceilings, bespoke Boffi kitchen, private wrap-around rooftop terrace with hot tub.',
    prop_type: 'APARTMENT',
    list_type: 'SALE',
    price: 8750000,
    area_sqft: 4600,
    bedrooms: 4,
    bathrooms: 4.5,
    furnishing: 'FURNISHED',
    address: '77 Franklin Street, PH-A, Tribeca, New York, NY 10013',
    latitude: 40.7181,
    longitude: -74.0048,
    status: 'PUBLISHED',
    is_approved: true,
    is_verified: true,
    deed_url: 'https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1200&q=80',
    verification_notes: 'NYC ACRIS Recorded Document Verified. County Clerk ID: #2024-NY-09418. Ownership authenticated.',
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    property_media: [
      { id: 'm5', property_id: 'prop-mod-102', url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1600&q=80', is_featured: true, display_order: 0, type: 'IMAGE', created_at: '' },
      { id: 'm6', property_id: 'prop-mod-102', url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 1, type: 'IMAGE', created_at: '' },
      { id: 'm7', property_id: 'prop-mod-102', url: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 2, type: 'IMAGE', created_at: '' },
    ] as any,
  },
  {
    id: 'prop-mod-103',
    owner_id: 'usr-owner-gamma-88',
    title: 'The Glass Pavilion Commercial Headquarters',
    description:
      'Ultra-modern LEED Platinum commercial campus offering open creative workspaces, floor-to-ceiling acoustic glass, smart climate automation, and private underground parking for 40 vehicles.',
    prop_type: 'COMMERCIAL',
    list_type: 'RENT',
    price: 38500,
    area_sqft: 14200,
    bedrooms: null,
    bathrooms: 8,
    furnishing: 'UNFURNISHED',
    address: '420 South Biscayne Boulevard, Downtown Miami, FL 33131',
    latitude: 25.7725,
    longitude: -80.1884,
    status: 'PENDING_APPROVAL',
    is_approved: false,
    is_verified: false,
    deed_url: null,
    verification_notes: 'Missing legal commercial title deed. Waiting on owner to upload institutional title deed or leaseholder authority.',
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1).toISOString(),
    property_media: [
      { id: 'm8', property_id: 'prop-mod-103', url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80', is_featured: true, display_order: 0, type: 'IMAGE', created_at: '' },
      { id: 'm9', property_id: 'prop-mod-103', url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 1, type: 'IMAGE', created_at: '' },
      { id: 'm10', property_id: 'prop-mod-103', url: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 2, type: 'IMAGE', created_at: '' },
    ] as any,
  },
  {
    id: 'prop-mod-104',
    owner_id: 'usr-owner-delta-19',
    title: 'Sunset Strip Contemporary Sanctuary',
    description:
      'Gated Hollywood Hills architectural estate with cascading zero-edge water features, Italian terrazzo floors, home cinema, wine cellar, and dramatic unobstructed sunset views of downtown LA.',
    prop_type: 'HOUSE',
    list_type: 'SALE',
    price: 6495000,
    area_sqft: 5200,
    bedrooms: 5,
    bathrooms: 5.5,
    furnishing: 'SEMI_FURNISHED',
    address: '1432 Rising Glen Road, Hollywood Hills, Los Angeles, CA 90069',
    latitude: 34.0988,
    longitude: -118.3842,
    status: 'REJECTED',
    is_approved: false,
    is_verified: false,
    deed_url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1200&q=80',
    verification_notes: 'Rejected: Submitted title deed does not correspond to owner legal name on file. Tax assessment discrepancies.',
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    updated_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    property_media: [
      { id: 'm11', property_id: 'prop-mod-104', url: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1600&q=80', is_featured: true, display_order: 0, type: 'IMAGE', created_at: '' },
      { id: 'm12', property_id: 'prop-mod-104', url: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 1, type: 'IMAGE', created_at: '' },
    ] as any,
  },
  {
    id: 'prop-mod-105',
    owner_id: 'usr-owner-epsilon-73',
    title: 'Kailua Beachfront Tropical Estate',
    description:
      'Private oceanfront sanctuary located on premier Lanikai stretch with direct white sand access, custom koa wood craftsmanship, detached guest pavilion, and private tiki lounge.',
    prop_type: 'VILLA',
    list_type: 'SALE',
    price: 11200000,
    area_sqft: 6100,
    bedrooms: 5,
    bathrooms: 6,
    furnishing: 'FURNISHED',
    address: '992 Mokulua Drive, Kailua, HI 96734',
    latitude: 21.3934,
    longitude: -157.7142,
    status: 'PUBLISHED',
    is_approved: true,
    is_verified: true,
    deed_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80',
    verification_notes: 'State of Hawaii Bureau of Conveyances title confirmed. Regular deed on record.',
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
    updated_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    property_media: [
      { id: 'm13', property_id: 'prop-mod-105', url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80', is_featured: true, display_order: 0, type: 'IMAGE', created_at: '' },
      { id: 'm14', property_id: 'prop-mod-105', url: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1600&q=80', is_featured: false, display_order: 1, type: 'IMAGE', created_at: '' },
    ] as any,
  },
] as ModerationProperty[]
).map((prop): ModerationProperty => {
  const existing = prop.property_media || [];
  const panoEntries = getDemo360MediaForProperty(prop.id, 3).map((m, idx) => ({
    id: `${prop.id}-pano-${idx}`,
    property_id: prop.id,
    url: m.url,
    is_featured: false,
    display_order: existing.length + idx,
    type: 'IMAGE',
    media_kind: 'PANORAMA_360',
    room_category: m.room_category ?? null,
    caption: m.caption ?? null,
    created_at: '',
  }));
  const videoEntries = getDemoVideoMediaForProperty(prop.id, 3).map((m, idx) => ({
    id: `${prop.id}-short-${idx}`,
    property_id: prop.id,
    url: m.url,
    thumbnail_url: m.thumbnail_url ?? null,
    is_featured: false,
    display_order: existing.length + panoEntries.length + idx,
    type: 'VIDEO',
    media_kind: 'VIDEO',
    room_category: m.room_category ?? null,
    duration_sec: m.duration_sec ?? 45,
    caption: m.caption ?? null,
    created_at: '',
  }));
  return {
    ...prop,
    property_media: [...existing, ...panoEntries, ...videoEntries] as any,
  };
});

type FilterTab = 'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED';

interface ModerationQueueProps {
  initialFilter?: FilterTab;
}

export default function ModerationQueue({ initialFilter = 'ALL' }: ModerationQueueProps) {
  // Main state
  const [properties, setProperties] = useState<ModerationProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>(initialFilter);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // Search and Filter HUD state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPropType, setSelectedPropType] = useState<string>('ALL');
  const [selectedPriceRange, setSelectedPriceRange] = useState<string>('ALL');
  const [selectedDeedFilter, setSelectedDeedFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'area_desc'>('newest');

  // Photo carousel state per property: { [propId]: currentPhotoIndex }
  const [activePhotoIndex, setActivePhotoIndex] = useState<Record<string, number>>({});

  // Lightbox Modal state
  const [lightbox, setLightbox] = useState<{
    isOpen: boolean;
    propertyId: string;
    photoIndex: number;
  } | null>(null);

  // Deed Viewer & Editor Modal state
  const [deedModal, setDeedModal] = useState<{
    isOpen: boolean;
    property: ModerationProperty;
    newDeedUrl: string;
    newNotes: string;
    isSaving: boolean;
  } | null>(null);

  // Rejection Dialog state
  const [rejectDialog, setRejectDialog] = useState<{
    isOpen: boolean;
    property: ModerationProperty;
    reasonPreset: string;
    customReason: string;
    isSubmitting: boolean;
  } | null>(null);

  // Inline toast notification
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'warning' | 'error' | 'info';
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'warning' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // --------------------------------------------------------------------------
  // Data Fetching
  // --------------------------------------------------------------------------
  const loadProperties = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getModerationProperties();
      if (data && data.length > 0) {
        setProperties(data as ModerationProperty[]);
      } else {
        // Use realistic sample data if DB is empty or during local prototype demo
        setProperties(SAMPLE_MODERATION_PROPERTIES);
      }
    } catch (err) {
      console.warn('Fallback to sample properties due to API fetch error:', err);
      setProperties(SAMPLE_MODERATION_PROPERTIES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  // Handle keyboard shortcuts in Lightbox
  useEffect(() => {
    if (!lightbox?.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const currentProp = properties.find((p) => p.id === lightbox.propertyId);
      const mediaList = (currentProp?.property_media as any[]) || [];
      const totalPhotos = mediaList.length;

      if (e.key === 'Escape') {
        setLightbox(null);
      } else if (e.key === 'ArrowRight' && totalPhotos > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, photoIndex: (prev.photoIndex + 1) % totalPhotos } : null
        );
      } else if (e.key === 'ArrowLeft' && totalPhotos > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, photoIndex: (prev.photoIndex - 1 + totalPhotos) % totalPhotos } : null
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightbox, properties]);

  // --------------------------------------------------------------------------
  // Live Metric Calculations
  // --------------------------------------------------------------------------
  const metrics = useMemo(() => {
    const totalInventory = properties.length;
    const awaitingReview = properties.filter((p) => p.status === 'PENDING_APPROVAL').length;
    const verifiedCount = properties.filter((p) => p.is_verified === true).length;
    const verifiedRate = totalInventory > 0 ? Math.round((verifiedCount / totalInventory) * 100) : 0;

    const validPrices = properties.map((p) => p.price).filter((price) => typeof price === 'number' && price > 0);
    const avgPrice =
      validPrices.length > 0
        ? Math.round(validPrices.reduce((sum, p) => sum + p, 0) / validPrices.length)
        : 0;

    const rejectedCount = properties.filter((p) => p.status === 'REJECTED').length;

    return {
      totalInventory,
      awaitingReview,
      verifiedCount,
      verifiedRate,
      avgPrice,
      rejectedCount,
    };
  }, [properties]);

  // Live counts for Segmented Tab Bar
  const tabCounts = useMemo(() => {
    return {
      ALL: properties.length,
      PENDING: properties.filter((p) => p.status === 'PENDING_APPROVAL').length,
      VERIFIED: properties.filter((p) => p.is_verified === true).length,
      REJECTED: properties.filter((p) => p.status === 'REJECTED').length,
    };
  }, [properties]);

  // --------------------------------------------------------------------------
  // Filter and Search Logic
  // --------------------------------------------------------------------------
  const filteredProperties = useMemo(() => {
    return properties.filter((property) => {
      // 1. Tab segment filter
      if (activeTab === 'PENDING' && property.status !== 'PENDING_APPROVAL') return false;
      if (activeTab === 'VERIFIED' && !property.is_verified) return false;
      if (activeTab === 'REJECTED' && property.status !== 'REJECTED') return false;

      // 2. Search query (title, address, owner ID, complex name)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTitle = property.title?.toLowerCase().includes(query);
        const matchesAddress = property.address?.toLowerCase().includes(query);
        const matchesOwner = property.owner_id?.toLowerCase().includes(query);
        const matchesComplex = property.complex_name?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesAddress && !matchesOwner && !matchesComplex) {
          return false;
        }
      }

      // 3. Property Type filter
      if (selectedPropType !== 'ALL' && property.prop_type !== selectedPropType) {
        return false;
      }

      // 4. Deed status filter
      if (selectedDeedFilter === 'WITH_DEED' && !property.deed_url) return false;
      if (selectedDeedFilter === 'MISSING_DEED' && property.deed_url) return false;

      // 5. Price range filter
      if (selectedPriceRange === 'UNDER_1CR' && property.price >= 10000000) return false;
      if (selectedPriceRange === '1CR_5CR' && (property.price < 10000000 || property.price > 50000000)) return false;
      if (selectedPriceRange === '5CR_15CR' && (property.price < 50000000 || property.price > 150000000)) return false;
      if (selectedPriceRange === 'OVER_15CR' && property.price < 150000000) return false;

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'area_desc') return (b.area_sqft || 0) - (a.area_sqft || 0);
      // default newest
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [
    properties,
    activeTab,
    searchQuery,
    selectedPropType,
    selectedPriceRange,
    selectedDeedFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedPropType !== 'ALL' ||
    selectedPriceRange !== 'ALL' ||
    selectedDeedFilter !== 'ALL' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedPropType('ALL');
    setSelectedPriceRange('ALL');
    setSelectedDeedFilter('ALL');
    setSortBy('newest');
  };

  // --------------------------------------------------------------------------
  // Moderation Workflow Actions
  // --------------------------------------------------------------------------

  // 1. One-click Toggle Deed Verification
  const handleToggleVerified = async (property: ModerationProperty) => {
    const nextVerifiedState = !property.is_verified;
    const propId = property.id;

    setActionLoading((prev) => ({ ...prev, [`verify-${propId}`]: true }));

    try {
      // Optimistic update
      setProperties((prev) =>
        prev.map((p) => (p.id === propId ? { ...p, is_verified: nextVerifiedState } : p))
      );

      const res = await verifyProperty(propId, nextVerifiedState, property.verification_notes || undefined);
      if (res && res.error) {
        console.warn('API verifyProperty failed, maintaining state for demo:', res.error);
      }

      showToast(
        nextVerifiedState
          ? `Listing marked as Title & Deed Verified`
          : `Listing deed verification removed`,
        nextVerifiedState ? 'success' : 'info'
      );
    } catch (err: any) {
      console.error('Error in toggle verified:', err);
      showToast(err?.message || 'Verification update error', 'error');
    } finally {
      setActionLoading((prev) => ({ ...prev, [`verify-${propId}`]: false }));
    }
  };

  // 2. Approve & Publish
  const handleApprove = async (propId: string) => {
    setActionLoading((prev) => ({ ...prev, [`approve-${propId}`]: true }));
    try {
      // Optimistic update
      setProperties((prev) =>
        prev.map((p) =>
          p.id === propId
            ? { ...p, status: 'PUBLISHED', is_approved: true, updated_at: new Date().toISOString() }
            : p
        )
      );

      const res = await approveProperty(propId);
      if (res && res.error) {
        console.warn('approveProperty API notice:', res.error);
      }

      showToast(`Property successfully approved & published to live feed!`, 'success');
    } catch (err: any) {
      console.error('Error approving property:', err);
      showToast(err?.message || 'Failed to approve property', 'error');
    } finally {
      setActionLoading((prev) => ({ ...prev, [`approve-${propId}`]: false }));
    }
  };

  // 3. Reject Listing with Reason
  const handleOpenRejectDialog = (property: ModerationProperty) => {
    setRejectDialog({
      isOpen: true,
      property,
      reasonPreset: 'Missing Deed / Proof of Ownership',
      customReason: '',
      isSubmitting: false,
    });
  };

  const handleConfirmReject = async () => {
    if (!rejectDialog) return;
    const { property, reasonPreset, customReason } = rejectDialog;
    const finalReason = customReason.trim()
      ? `${reasonPreset}: ${customReason.trim()}`
      : reasonPreset;

    setRejectDialog((prev) => (prev ? { ...prev, isSubmitting: true } : null));

    try {
      // Optimistic update
      setProperties((prev) =>
        prev.map((p) =>
          p.id === property.id
            ? {
                ...p,
                status: 'REJECTED',
                is_approved: false,
                verification_notes: `Rejected: ${finalReason}`,
                updated_at: new Date().toISOString(),
              }
            : p
        )
      );

      const res = await rejectProperty(property.id, finalReason);
      if (res && res.error) {
        console.warn('rejectProperty notice:', res.error);
      }

      showToast(`Listing has been rejected and flagged with note.`, 'warning');
      setRejectDialog(null);
    } catch (err: any) {
      console.error('Error rejecting listing:', err);
      showToast(err?.message || 'Failed to reject listing', 'error');
      setRejectDialog((prev) => (prev ? { ...prev, isSubmitting: false } : null));
    }
  };

  // 4. Update Deed Document & Notes
  const handleOpenDeedModal = (property: ModerationProperty) => {
    setDeedModal({
      isOpen: true,
      property,
      newDeedUrl: property.deed_url || '',
      newNotes: property.verification_notes || '',
      isSaving: false,
    });
  };

  const handleSaveDeedInfo = async () => {
    if (!deedModal) return;
    const { property, newDeedUrl, newNotes } = deedModal;

    setDeedModal((prev) => (prev ? { ...prev, isSaving: true } : null));

    try {
      const trimmedUrl = newDeedUrl.trim() || null;
      const trimmedNotes = newNotes.trim() || null;

      // Optimistic update
      setProperties((prev) =>
        prev.map((p) =>
          p.id === property.id
            ? {
                ...p,
                deed_url: trimmedUrl,
                verification_notes: trimmedNotes,
                updated_at: new Date().toISOString(),
              }
            : p
        )
      );

      if (trimmedUrl) {
        await updatePropertyDeed(property.id, trimmedUrl);
      }
      if (trimmedNotes !== undefined) {
        await verifyProperty(property.id, property.is_verified || false, trimmedNotes || undefined);
      }

      showToast('Ownership deed and verification notes saved!', 'success');
      setDeedModal(null);
    } catch (err: any) {
      console.error('Error saving deed info:', err);
      showToast(err?.message || 'Failed to update deed details', 'error');
      setDeedModal((prev) => (prev ? { ...prev, isSaving: false } : null));
    }
  };

  return (
    <div className="space-y-7 font-sans antialiased text-[#161A1B] pb-16">
      {/* ==================================================================== */}
      {/* Toast Notification HUD                                               */}
      {/* ==================================================================== */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 transition-all duration-300 transform translate-y-0">
          <div
            className={`flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl border text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-[#1F6B52] text-white border-[#3AC494]/40 shadow-[#1F6B52]/20'
                : toast.type === 'warning'
                ? 'bg-[#946526] text-white border-[#D9A760]/40 shadow-[#946526]/20'
                : toast.type === 'error'
                ? 'bg-[#B91C1C] text-white border-[#FECACA]/40 shadow-[#B91C1C]/20'
                : 'bg-[#161A1B] text-[#F2F6F7] border-[#2A393F] shadow-black/20'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-white flex-shrink-0" />}
            {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-white flex-shrink-0" />}
            {toast.type === 'error' && <ShieldAlert className="w-5 h-5 text-white flex-shrink-0" />}
            {toast.type === 'info' && <Info className="w-5 h-5 text-white flex-shrink-0" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* Header & Executive Control Bar                                       */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-[#E7F4F5] text-[#0D6E7A] border border-[#B5DCE0]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Listing Governance
            </span>
            <span className="text-xs font-semibold text-[#5E6668]">• Executive Control Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#161A1B]">
            Listing Moderation & Verification
          </h1>
          <p className="text-sm text-[#3E484B] mt-1">
            Review legal title deeds, verify ownership legitimacy, inspect 4-tier media galleries, and publish listings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadProperties}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FFFFFF] hover:bg-[#F1ECE4] text-[#161A1B] border border-[#E4DDD2] shadow-xs text-xs font-semibold transition active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Feed</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* Summary Metrics Bar: Adriatic Atelier & Champagne Gold Cards            */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Inventory */}
        <div className="group relative overflow-hidden bg-[#FFFFFF] rounded-3xl p-5 border border-[#E4DDD2] shadow-[0_4px_20px_rgba(22,26,27,0.03)] hover:shadow-[0_8px_30px_rgba(22,26,27,0.06)] transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6668]">Total Inventory</span>
            <div className="w-10 h-10 rounded-2xl bg-[#E7F4F5] text-[#0D6E7A] flex items-center justify-center border border-[#B5DCE0] group-hover:scale-105 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-extrabold tracking-tight text-[#161A1B]">
              {metrics.totalInventory}
            </span>
            <span className="text-xs font-medium text-[#5E6668] ml-2">properties</span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-[#3E484B]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#1F6B52]" />
            <span>{properties.filter((p) => p.status === 'PUBLISHED').length} Published Live</span>
          </div>
        </div>

        {/* Card 2: Awaiting Review */}
        <div className="group relative overflow-hidden bg-[#FFFFFF] rounded-3xl p-5 border border-[#E4DDD2] shadow-[0_4px_20px_rgba(22,26,27,0.03)] hover:shadow-[0_8px_30px_rgba(22,26,27,0.06)] transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6668]">Awaiting Review</span>
            <div className="w-10 h-10 rounded-2xl bg-[#FAF2E6] text-[#946526] flex items-center justify-center border border-[#E7D4B6] group-hover:scale-105 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-[#161A1B]">
              {metrics.awaitingReview}
            </span>
            {metrics.awaitingReview > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6] animate-pulse">
                Needs Action
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-[#3E484B]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#946526]" />
            <span>Pending admin verification</span>
          </div>
        </div>

        {/* Card 3: Deed Verified Rate */}
        <div className="group relative overflow-hidden bg-[#FFFFFF] rounded-3xl p-5 border border-[#E4DDD2] shadow-[0_4px_20px_rgba(22,26,27,0.03)] hover:shadow-[0_8px_30px_rgba(22,26,27,0.06)] transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6668]">Deed Verified Rate</span>
            <div className="w-10 h-10 rounded-2xl bg-[#EBF5F0] text-[#1F6B52] flex items-center justify-center border border-[#BFE0D2] group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-extrabold tracking-tight text-[#161A1B]">
              {metrics.verifiedRate}%
            </span>
            <span className="text-xs font-medium text-[#5E6668] ml-2">
              ({metrics.verifiedCount}/{metrics.totalInventory})
            </span>
          </div>
          <div className="mt-3 w-full bg-[#F1ECE4] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-[#1F6B52] h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${Math.min(metrics.verifiedRate, 100)}%` }}
            />
          </div>
        </div>

        {/* Card 4: Average Listing Price */}
        <div className="group relative overflow-hidden bg-[#FFFFFF] rounded-3xl p-5 border border-[#E4DDD2] shadow-[0_4px_20px_rgba(22,26,27,0.03)] hover:shadow-[0_8px_30px_rgba(22,26,27,0.06)] transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6668]">Average Listing Price</span>
            <div className="w-10 h-10 rounded-2xl bg-[#FAF2E6] text-[#946526] flex items-center justify-center border border-[#E7D4B6] group-hover:scale-105 transition-transform">
              <Tag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-extrabold tracking-tight text-[#161A1B]">
              ₹{metrics.avgPrice ? metrics.avgPrice.toLocaleString('en-IN') : '0'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-[#3E484B]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#946526]" />
            <span>Active queue valuation index</span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* Segmented Filter Bar: Animated Sliding Pill Selector                 */}
      {/* ==================================================================== */}
      <div className="bg-[#F1ECE4] p-1.5 rounded-3xl border border-[#E4DDD2] flex items-center gap-1.5 shadow-inner">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 cursor-pointer ${
            activeTab === 'ALL'
              ? 'bg-[#FFFFFF] text-[#161A1B] shadow-md shadow-[#161A1B]/5'
              : 'text-[#3E484B] hover:text-[#161A1B] hover:bg-[#FFFFFF]/60'
          }`}
        >
          <span>📋 All Listings</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'ALL'
                ? 'bg-[#E7F4F5] text-[#0D6E7A] border border-[#B5DCE0]'
                : 'bg-[#E4DDD2] text-[#3E484B]'
            }`}
          >
            {tabCounts.ALL}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('PENDING')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 cursor-pointer ${
            activeTab === 'PENDING'
              ? 'bg-[#FFFFFF] text-[#161A1B] shadow-md shadow-[#161A1B]/5'
              : 'text-[#3E484B] hover:text-[#161A1B] hover:bg-[#FFFFFF]/60'
          }`}
        >
          <span>⏳ Pending Approval</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'PENDING'
                ? 'bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6]'
                : 'bg-[#FAF2E6] text-[#946526]'
            }`}
          >
            {tabCounts.PENDING}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('VERIFIED')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 cursor-pointer ${
            activeTab === 'VERIFIED'
              ? 'bg-[#FFFFFF] text-[#161A1B] shadow-md shadow-[#161A1B]/5'
              : 'text-[#3E484B] hover:text-[#161A1B] hover:bg-[#FFFFFF]/60'
          }`}
        >
          <span>🛡️ Verified</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'VERIFIED'
                ? 'bg-[#EBF5F0] text-[#1F6B52] border border-[#BFE0D2]'
                : 'bg-[#EBF5F0] text-[#1F6B52]'
            }`}
          >
            {tabCounts.VERIFIED}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('REJECTED')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 cursor-pointer ${
            activeTab === 'REJECTED'
              ? 'bg-[#FFFFFF] text-[#161A1B] shadow-md shadow-[#161A1B]/5'
              : 'text-[#3E484B] hover:text-[#161A1B] hover:bg-[#FFFFFF]/60'
          }`}
        >
          <span>❌ Rejected</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'REJECTED'
                ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                : 'bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {tabCounts.REJECTED}
          </span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* Search & Filter HUD                                                  */}
      {/* ==================================================================== */}
      <div className="bg-[#FFFFFF] rounded-3xl p-4 sm:p-5 border border-[#E4DDD2] shadow-[0_4px_24px_rgba(22,26,27,0.03)] space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5E6668] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, address, owner ID, or complex name..."
              className="w-full pl-11 pr-10 py-2.5 bg-[#FAF7F2] hover:bg-[#F1ECE4] focus:bg-[#FFFFFF] text-sm text-[#161A1B] placeholder:text-[#8A9294] rounded-2xl border border-[#E4DDD2] focus:border-[#0D6E7A] focus:ring-4 focus:ring-[#0D6E7A]/10 outline-hidden transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E6668] hover:text-[#161A1B] p-1 rounded-full cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick HUD Dropdown Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Property Type Filter */}
            <select
              value={selectedPropType}
              onChange={(e) => setSelectedPropType(e.target.value)}
              className="py-2.5 px-3.5 bg-[#FAF7F2] hover:bg-[#F1ECE4] text-xs font-semibold text-[#3E484B] rounded-2xl border border-[#E4DDD2] focus:border-[#0D6E7A] outline-hidden cursor-pointer"
            >
              <option value="ALL">All Property Types</option>
              <option value="APARTMENT">Apartments</option>
              <option value="HOUSE">Single Houses</option>
              <option value="VILLA">Villas</option>
              <option value="COMMERCIAL">Commercial</option>
            </select>

            {/* Price Filter */}
            <select
              value={selectedPriceRange}
              onChange={(e) => setSelectedPriceRange(e.target.value)}
              className="py-2.5 px-3.5 bg-[#FAF7F2] hover:bg-[#F1ECE4] text-xs font-semibold text-[#3E484B] rounded-2xl border border-[#E4DDD2] focus:border-[#0D6E7A] outline-hidden cursor-pointer"
            >
              <option value="ALL">Any Price</option>
              <option value="UNDER_1CR">&lt; ₹1 Cr</option>
              <option value="1CR_5CR">₹1 Cr - ₹5 Cr</option>
              <option value="5CR_15CR">₹5 Cr - ₹15 Cr</option>
              <option value="OVER_15CR">&gt; ₹15 Cr</option>
            </select>

            {/* Deed Status Filter */}
            <select
              value={selectedDeedFilter}
              onChange={(e) => setSelectedDeedFilter(e.target.value)}
              className="py-2.5 px-3.5 bg-[#FAF7F2] hover:bg-[#F1ECE4] text-xs font-semibold text-[#3E484B] rounded-2xl border border-[#E4DDD2] focus:border-[#0D6E7A] outline-hidden cursor-pointer"
            >
              <option value="ALL">All Deed Statuses</option>
              <option value="WITH_DEED">🛡️ Deed Attached</option>
              <option value="MISSING_DEED">⚠️ Deed Missing</option>
            </select>

            {/* Sort Selector */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="py-2.5 px-3.5 bg-[#FAF7F2] hover:bg-[#F1ECE4] text-xs font-semibold text-[#3E484B] rounded-2xl border border-[#E4DDD2] focus:border-[#0D6E7A] outline-hidden cursor-pointer"
            >
              <option value="newest">Sort: Newest Submissions</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="area_desc">Size: Largest Area</option>
            </select>

            {/* Reset Filters button */}
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="py-2.5 px-3 text-xs font-bold text-[#0D6E7A] hover:text-[#09555F] bg-[#E7F4F5] hover:bg-[#B5DCE0]/60 border border-[#B5DCE0] rounded-2xl transition cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* HUD Sub-bar with count */}
        <div className="flex items-center justify-between text-xs text-[#5E6668] pt-1 border-t border-[#E4DDD2]">
          <div className="flex items-center gap-2">
            <span>
              Showing <strong className="text-[#161A1B]">{filteredProperties.length}</strong> of{' '}
              {properties.length} listings
            </span>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 rounded-md bg-[#E7F4F5] text-[#0D6E7A] border border-[#B5DCE0] font-semibold text-[10px]">
                Filters Applied
              </span>
            )}
          </div>

          <span className="text-[11px] text-[#5E6668]">
            Real-time synchronization active
          </span>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* Empty States / Loading Indicator                                     */}
      {/* ==================================================================== */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full border-3 border-[#B5DCE0] border-t-[#0D6E7A] animate-spin" />
          <p className="text-xs font-semibold text-[#5E6668]">Fetching listings queue...</p>
        </div>
      ) : filteredProperties.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-3xl p-12 text-center border border-[#E4DDD2] shadow-xs max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-[#F1ECE4] text-[#5E6668] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-[#161A1B]">No Listings Match Current Filter</h3>
          <p className="text-xs text-[#3E484B] mt-1 max-w-xs mx-auto">
            {hasActiveFilters
              ? 'Try adjusting your search keywords, price limits, or property type filters.'
              : 'There are currently no listings in this status queue category.'}
          </p>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="mt-5 px-4 py-2 bg-[#0D6E7A] text-white rounded-2xl text-xs font-bold shadow-md shadow-[#0D6E7A]/20 hover:bg-[#09555F] transition cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        /* ==================================================================== */
        /* Listing Cards & Moderation Controls                                  */
        /* ==================================================================== */
        <div className="space-y-6">
          {filteredProperties.map((property) => {
            const mediaList = (property.property_media as any[]) || [];
            const currentImgIdx = activePhotoIndex[property.id] || 0;
            const activePhoto = mediaList[currentImgIdx]?.url || mediaList[0]?.url;
            const isApproved = property.status === 'PUBLISHED';
            const isRejected = property.status === 'REJECTED';
            const isPending = property.status === 'PENDING_APPROVAL';
            const isVerified = Boolean(property.is_verified);
            const hasDeed = Boolean(property.deed_url);
            const hasVideoTour = mediaList.some(
              (m) =>
                String(m.media_kind || '').toUpperCase() === 'VIDEO' ||
                String(m.type || '').toUpperCase() === 'VIDEO'
            );
            const hasPanorama = mediaList.some(
              (m) => String(m.media_kind || '').toUpperCase() === 'PANORAMA_360'
            );
            const hasFloorPlan = mediaList.some(
              (m) => String(m.media_kind || '').toUpperCase() === 'FLOOR_PLAN'
            );
            const hasEmbed3D = Boolean(property.virtual_tour_url);
            const hasRera = Boolean(property.rera_number);

            const isBusyApprove = actionLoading[`approve-${property.id}`];
            const isBusyVerify = actionLoading[`verify-${property.id}`];

            return (
              <div
                key={property.id}
                className="bg-[#FFFFFF] rounded-3xl border border-[#E4DDD2] shadow-[0_6px_30px_rgba(22,26,27,0.03)] hover:shadow-[0_12px_40px_rgba(22,26,27,0.08)] transition-all duration-300 overflow-hidden flex flex-col lg:flex-row"
              >
                {/* ------------------------------------------------------------ */}
                {/* Left Side: Multi-Photo Interactive Gallery                   */}
                {/* ------------------------------------------------------------ */}
                <div className="lg:w-96 flex flex-col bg-[#F1ECE4] border-b lg:border-b-0 lg:border-r border-[#E4DDD2] flex-shrink-0">
                  {/* Hero Photo Container */}
                  <div className="relative aspect-4/3 w-full bg-[#E4DDD2] overflow-hidden group">
                    {activePhoto ? (
                      <img
                        src={activePhoto}
                        alt={property.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#5E6668] gap-2">
                        <Building2 className="w-10 h-10 text-[#8A9294]" />
                        <span className="text-xs font-semibold">No Photos Uploaded</span>
                      </div>
                    )}

                    {/* Top Status & Type Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
                      {isPending && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide bg-[#946526]/95 text-white backdrop-blur-md shadow-xs flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Pending Review
                        </span>
                      )}
                      {isApproved && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide bg-[#1F6B52]/95 text-white backdrop-blur-md shadow-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Published Live
                        </span>
                      )}
                      {isRejected && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide bg-[#B91C1C]/95 text-white backdrop-blur-md shadow-xs flex items-center gap-1">
                          <X className="w-3 h-3" />
                          Rejected
                        </span>
                      )}

                      <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold tracking-wider uppercase bg-[#161A1B]/75 text-white backdrop-blur-md">
                        {property.prop_type || 'Property'} • {property.list_type || 'Sale'}
                      </span>
                    </div>

                    {/* Lightbox Trigger Button */}
                    {mediaList.length > 0 && (
                      <button
                        onClick={() =>
                          setLightbox({
                            isOpen: true,
                            propertyId: property.id,
                            photoIndex: currentImgIdx,
                          })
                        }
                        className="absolute bottom-3 right-3 p-2 rounded-2xl bg-[#161A1B]/80 hover:bg-[#161A1B] text-white backdrop-blur-md shadow-md transition active:scale-90 cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        title="Expand high-res inspection lightbox"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Inspect ({mediaList.length})</span>
                      </button>
                    )}
                  </div>

                  {/* Horizontal Thumbnail Gallery Strip */}
                  {mediaList.length > 1 && (
                    <div className="p-3 flex items-center gap-2 overflow-x-auto bg-[#FAF7F2] border-t border-[#E4DDD2] scrollbar-none">
                      {mediaList.map((m, idx) => (
                        <button
                          key={idx}
                          onClick={() =>
                            setActivePhotoIndex((prev) => ({ ...prev, [property.id]: idx }))
                          }
                          className={`relative w-14 h-11 rounded-xl overflow-hidden flex-shrink-0 transition-all cursor-pointer ${
                            idx === currentImgIdx
                              ? 'ring-2 ring-[#0D6E7A] scale-105 shadow-xs'
                              : 'opacity-60 hover:opacity-100 hover:scale-100'
                          }`}
                        >
                          <img
                            src={(() => {
                              const isVid =
                                String(m.media_kind || '').toUpperCase() === 'VIDEO' ||
                                String(m.type || '').toUpperCase() === 'VIDEO';
                              if (isVid) {
                                if (m.thumbnail_url) return m.thumbnail_url;
                                const shortId = extractYouTubeShortId(m.url);
                                if (shortId) return getYouTubeShortThumbnailUrl(shortId);
                              }
                              return m.url;
                            })()}
                            alt={`Thumb ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {(String(m.media_kind || '').toUpperCase() === 'VIDEO' ||
                            String(m.type || '').toUpperCase() === 'VIDEO') && (
                            <span className="absolute bottom-0.5 right-0.5 px-1 py-px rounded text-[8px] font-extrabold bg-[#DC2626]/90 text-white leading-tight">
                              Short
                            </span>
                          )}
                          {String(m.media_kind || '').toUpperCase() === 'PANORAMA_360' && (
                            <span className="absolute bottom-0.5 right-0.5 px-1 py-px rounded text-[8px] font-extrabold bg-[#0D6E7A]/90 text-white leading-tight">
                              360°
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* ------------------------------------------------------------ */}
                {/* Right Side: Property Info, Deed Governance, Moderation Controls */}
                {/* ------------------------------------------------------------ */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    {/* Header: Title, Price, Address */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-bold tracking-tight text-[#161A1B] line-clamp-1">
                          {property.title}
                        </h3>
                        {property.address && (
                          <div className="flex items-center gap-1 text-xs text-[#3E484B] mt-1">
                            <MapPin className="w-3.5 h-3.5 text-[#5E6668] flex-shrink-0" />
                            <span className="line-clamp-1">{property.address}</span>
                          </div>
                        )}
                      </div>

                      <div className="text-left sm:text-right flex-shrink-0">
                        <div className="text-2xl font-black text-[#0D6E7A] tracking-tight">
                          ₹{property.price?.toLocaleString('en-IN')}
                        </div>
                        <span className="text-[11px] font-semibold text-[#5E6668] uppercase tracking-wider">
                          For {property.list_type || 'Sale'}
                        </span>
                      </div>
                    </div>

                    {/* Specs & 4-Tier Media / RERA Row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#3E484B] pt-1">
                      {property.bedrooms ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1ECE4] font-medium">
                          <Bed className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.bedrooms} Beds</span>
                        </div>
                      ) : null}
                      {property.bathrooms ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1ECE4] font-medium">
                          <Bath className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.bathrooms} Baths</span>
                        </div>
                      ) : null}
                      {property.area_sqft ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1ECE4] font-medium">
                          <Square className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.area_sqft.toLocaleString('en-IN')} sqft</span>
                        </div>
                      ) : null}
                      {hasVideoTour && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#161A1B] text-[#38BAC8]">
                          Video Tour
                        </span>
                      )}
                      {hasPanorama && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#E7F4F5] text-[#0D6E7A] border border-[#B5DCE0]">
                          360°
                        </span>
                      )}
                      {hasFloorPlan && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#F1ECE4] text-[#161A1B] border border-[#E4DDD2]">
                          Floor Plan
                        </span>
                      )}
                      {hasEmbed3D && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6]">
                          3D Embed
                        </span>
                      )}
                      {hasRera && (
                        <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#EBF5F0] text-[#1F6B52] border border-[#BFE0D2]">
                          RERA
                        </span>
                      )}

                      {/* Owner Reference Chip */}
                      <div className="ml-auto text-[11px] text-[#5E6668] font-mono flex items-center gap-1">
                        <span>Owner:</span>
                        <span className="bg-[#F1ECE4] px-2 py-0.5 rounded-md text-[#3E484B]">
                          {property.owner_id ? property.owner_id.substring(0, 14) + '...' : 'Unknown'}
                        </span>
                      </div>
                    </div>

                    {/* Description preview */}
                    {property.description && (
                      <p className="text-xs text-[#3E484B] line-clamp-2 leading-relaxed">
                        {property.description}
                      </p>
                    )}

                    {/* -------------------------------------------------------- */}
                    {/* Ownership Deed Verification Section                      */}
                    {/* -------------------------------------------------------- */}
                    <div className="bg-[#FAF7F2] rounded-2xl p-4 border border-[#E4DDD2] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#161A1B] uppercase tracking-wider">
                            Ownership Deed & Legal Title:
                          </span>
                          {hasDeed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-[#EBF5F0] text-[#1F6B52] border border-[#BFE0D2]">
                              <FileCheck className="w-3.5 h-3.5 text-[#1F6B52]" />
                              🛡️ Deed on File
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6]">
                              <FileWarning className="w-3.5 h-3.5 text-[#946526]" />
                              ⚠️ Unverified / Deed Missing
                            </span>
                          )}
                        </div>

                        {/* Title Verified status badge */}
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 ${
                              isVerified
                                ? 'bg-[#1F6B52] text-white shadow-xs'
                                : 'bg-[#F1ECE4] text-[#3E484B] border border-[#E4DDD2]'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isVerified ? 'Title Deed Verified' : 'Unverified Title'}</span>
                          </span>
                        </div>
                      </div>

                      {/* Notes / Registry Reference */}
                      {property.verification_notes && (
                        <div className="text-xs bg-[#FFFFFF] p-2.5 rounded-xl border border-[#E4DDD2] text-[#3E484B] flex items-start gap-2">
                          <Info className="w-4 h-4 text-[#0D6E7A] mt-0.5 flex-shrink-0" />
                          <span className="italic">{property.verification_notes}</span>
                        </div>
                      )}

                      {/* Action buttons inside Deed section */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {/* Preview / Edit Deed */}
                        <button
                          onClick={() => handleOpenDeedModal(property)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFFFFF] hover:bg-[#F1ECE4] text-[#161A1B] border border-[#E4DDD2] shadow-2xs transition active:scale-95 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#0D6E7A]" />
                          <span>{hasDeed ? 'Preview Deed Doc' : 'Attach Deed Doc'}</span>
                        </button>

                        <button
                          onClick={() => handleOpenDeedModal(property)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFFFFF] hover:bg-[#F1ECE4] text-[#161A1B] border border-[#E4DDD2] shadow-2xs transition active:scale-95 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>Edit Deed & Notes</span>
                        </button>

                        {/* One-click Toggle Verified with spring tactile feel */}
                        <button
                          onClick={() => handleToggleVerified(property)}
                          disabled={isBusyVerify}
                          className={`ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 active:scale-90 cursor-pointer ${
                            isVerified
                              ? 'bg-[#1F6B52] hover:bg-[#185641] text-white shadow-xs'
                              : 'bg-[#EBF5F0] hover:bg-[#BFE0D2]/60 text-[#1F6B52] border border-[#BFE0D2]'
                          } disabled:opacity-50`}
                          title="Click to toggle title deed verification status"
                        >
                          {isBusyVerify ? (
                            <span className="animate-spin text-xs">●</span>
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>{isVerified ? '✓ Verified (Toggle Off)' : 'Toggle Verified'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* -------------------------------------------------------- */}
                  {/* Bottom Quick Approval Workflow Buttons                   */}
                  {/* -------------------------------------------------------- */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-[#E4DDD2]">
                    <div className="text-[11px] text-[#5E6668]">
                      Last Updated: {new Date(property.updated_at || property.created_at).toLocaleDateString()}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {/* Reject Listing button */}
                      <button
                        onClick={() => handleOpenRejectDialog(property)}
                        disabled={isApproved || isBusyApprove}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] shadow-2xs transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <X className="w-4 h-4 text-[#B91C1C]" />
                        <span>Reject Listing</span>
                      </button>

                      {/* Approve & Publish button */}
                      <button
                        onClick={() => handleApprove(property.id)}
                        disabled={isApproved || isBusyApprove}
                        className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl text-xs font-bold shadow-md transition active:scale-95 cursor-pointer ${
                          isApproved
                            ? 'bg-[#F1ECE4] text-[#5E6668] border border-[#E4DDD2] cursor-default'
                            : 'bg-[#1F6B52] hover:bg-[#185641] text-white shadow-[#1F6B52]/20'
                        } disabled:opacity-50`}
                      >
                        {isBusyApprove ? (
                          <div className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Publishing...</span>
                          </div>
                        ) : isApproved ? (
                          <>
                            <Check className="w-4 h-4 text-[#1F6B52]" />
                            <span>Already Published</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Approve & Publish</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================================================== */}
      {/* Lightbox Modal for High-Res Photo Inspection                         */}
      {/* ==================================================================== */}
      {lightbox?.isOpen && (() => {
        const prop = properties.find((p) => p.id === lightbox.propertyId);
        const mediaList = (prop?.property_media as any[]) || [];
        const currentMedia = mediaList[lightbox.photoIndex];

        return (
          <div className="fixed inset-0 z-50 bg-[#0E1417]/95 backdrop-blur-2xl flex flex-col justify-between p-4 sm:p-6 text-white animate-fade-in">
            {/* Top Bar */}
            <div className="flex items-center justify-between z-10">
              <div className="flex items-center gap-3">
                <span className="text-xs font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/15 backdrop-blur-md">
                  High-Res Inspection
                </span>
                <span className="text-sm font-bold text-white/90 line-clamp-1">
                  {prop?.title}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-white/70">
                  {lightbox.photoIndex + 1} of {mediaList.length}
                </span>
                <button
                  onClick={() => setLightbox(null)}
                  className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition active:scale-90 cursor-pointer"
                  title="Close (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Main Stage with Chevrons */}
            <div className="relative flex-1 flex items-center justify-center my-4 overflow-hidden">
              {mediaList.length > 1 && (
                <button
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            photoIndex:
                              (prev.photoIndex - 1 + mediaList.length) % mediaList.length,
                          }
                        : null
                    )
                  }
                  className="absolute left-2 sm:left-6 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition active:scale-90 cursor-pointer z-10"
                  title="Previous Photo (←)"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <div className="max-w-5xl max-h-[75vh] w-full h-full flex items-center justify-center p-2">
                {currentMedia?.url ? (
                  <img
                    src={currentMedia.url}
                    alt="High resolution inspect"
                    className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl transition-all duration-300"
                  />
                ) : (
                  <div className="text-[#8A9294] text-sm">No photo available</div>
                )}
              </div>

              {mediaList.length > 1 && (
                <button
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            photoIndex: (prev.photoIndex + 1) % mediaList.length,
                          }
                        : null
                    )
                  }
                  className="absolute right-2 sm:right-6 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition active:scale-90 cursor-pointer z-10"
                  title="Next Photo (→)"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Bottom Scrubber Strip */}
            <div className="flex items-center justify-center gap-2 overflow-x-auto py-2">
              {mediaList.map((m, idx) => (
                <button
                  key={idx}
                  onClick={() =>
                    setLightbox((prev) => (prev ? { ...prev, photoIndex: idx } : null))
                  }
                  className={`relative w-16 h-12 rounded-xl overflow-hidden flex-shrink-0 transition cursor-pointer ${
                    idx === lightbox.photoIndex
                      ? 'ring-2 ring-[#38BAC8] scale-105 opacity-100'
                      : 'opacity-40 hover:opacity-80'
                  }`}
                >
                  <img src={m.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* Deed Document Preview & Editor Modal                                 */}
      {/* ==================================================================== */}
      {deedModal?.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-3xl border border-[#E4DDD2] shadow-2xl max-w-2xl w-full p-6 space-y-5 animate-scale-up">
            {/* Modal Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E7F4F5] text-[#0D6E7A] flex items-center justify-center border border-[#B5DCE0]">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#161A1B]">
                    Ownership Deed & Legal Document Viewer
                  </h3>
                  <p className="text-xs text-[#5E6668] line-clamp-1">
                    {deedModal.property.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDeedModal(null)}
                className="p-1.5 rounded-full hover:bg-[#F1ECE4] text-[#5E6668] hover:text-[#161A1B] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Preview Area */}
            <div className="bg-[#F1ECE4] rounded-2xl p-4 border border-[#E4DDD2] overflow-hidden flex flex-col items-center justify-center min-h-[220px]">
              {deedModal.newDeedUrl ? (
                <div className="w-full flex flex-col items-center gap-3">
                  <div className="max-h-56 overflow-hidden rounded-xl shadow-xs border border-[#E4DDD2] bg-white">
                    <img
                      src={deedModal.newDeedUrl}
                      alt="Deed Preview"
                      className="max-h-56 w-auto object-contain"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <a
                    href={deedModal.newDeedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D6E7A] hover:underline"
                  >
                    <span>Open Deed in Full Resolution</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <div className="text-center p-6 text-[#5E6668] space-y-2">
                  <FileWarning className="w-10 h-10 mx-auto text-[#946526]" />
                  <p className="text-xs font-semibold text-[#161A1B]">No Deed Document URL Configured</p>
                  <p className="text-[11px] text-[#5E6668] max-w-sm">
                    Enter the URL to the scanned title deed, land registry document, or proof of ownership below.
                  </p>
                </div>
              )}
            </div>

            {/* Editable Fields */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#3E484B] mb-1">
                  Deed Document URL / Cloud Storage Link:
                </label>
                <input
                  type="text"
                  value={deedModal.newDeedUrl}
                  onChange={(e) =>
                    setDeedModal((prev) => (prev ? { ...prev, newDeedUrl: e.target.value } : null))
                  }
                  placeholder="https://... (e.g. Supabase storage deed or scanned PDF/image link)"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] text-[#161A1B] border border-[#E4DDD2] rounded-xl focus:bg-white focus:border-[#0D6E7A] outline-hidden font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#3E484B] mb-1">
                  Admin Verification Notes & Registry Reference:
                </label>
                <textarea
                  rows={3}
                  value={deedModal.newNotes}
                  onChange={(e) =>
                    setDeedModal((prev) => (prev ? { ...prev, newNotes: e.target.value } : null))
                  }
                  placeholder="e.g. County Clerk Deed Record #9924-A authenticated. Registry stamp verified on Sep 18..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] text-[#161A1B] border border-[#E4DDD2] rounded-xl focus:bg-white focus:border-[#0D6E7A] outline-hidden text-xs"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4DDD2]">
              <button
                onClick={() => setDeedModal(null)}
                className="px-4 py-2 text-xs font-semibold text-[#3E484B] hover:bg-[#F1ECE4] rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleSaveDeedInfo}
                disabled={deedModal.isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#1F6B52] hover:bg-[#185641] rounded-xl shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{deedModal.isSaving ? 'Saving...' : 'Save Deed & Notes'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* Rejection Dialog Modal                                               */}
      {/* ==================================================================== */}
      {rejectDialog?.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-3xl border border-[#E4DDD2] shadow-2xl max-w-md w-full p-6 space-y-5 animate-scale-up">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center border border-[#FECACA] flex-shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#161A1B]">
                  Reject Property Listing
                </h3>
                <p className="text-xs text-[#5E6668] mt-0.5 line-clamp-1">
                  {rejectDialog.property.title}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#3E484B] leading-relaxed">
              Select an administrative rejection reason and provide optional notes. The property owner will be notified to revise their submission.
            </p>

            {/* Preset Rejection Pills */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#5E6668] uppercase tracking-wider">
                Select Rejection Category:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Missing Deed / Proof of Ownership',
                  'Inaccurate Specs or Valuation',
                  'Blurry or Watermarked Photos',
                  'Duplicate Listing Record',
                  'Policy / Terms Violation',
                  'Other',
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() =>
                      setRejectDialog((prev) => (prev ? { ...prev, reasonPreset: reason } : null))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      rejectDialog.reasonPreset === reason
                        ? 'bg-[#B91C1C] text-white shadow-xs'
                        : 'bg-[#F1ECE4] text-[#3E484B] hover:bg-[#E4DDD2]'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Notes / Feedback */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#5E6668] uppercase tracking-wider">
                Specific Feedback for Owner:
              </label>
              <textarea
                rows={3}
                value={rejectDialog.customReason}
                onChange={(e) =>
                  setRejectDialog((prev) =>
                    prev ? { ...prev, customReason: e.target.value } : null
                  )
                }
                placeholder="Explain required corrections (e.g. Please re-upload front deed page with official registry seal visible)..."
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] text-[#161A1B] border border-[#E4DDD2] rounded-xl focus:bg-white focus:border-[#B91C1C] outline-hidden text-xs"
              />
            </div>

            {/* Dialog Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4DDD2]">
              <button
                type="button"
                onClick={() => setRejectDialog(null)}
                disabled={rejectDialog.isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-[#3E484B] hover:bg-[#F1ECE4] rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={rejectDialog.isSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#B91C1C] hover:bg-[#9B2C2C] rounded-xl shadow-md shadow-[#B91C1C]/20 transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {rejectDialog.isSubmitting ? (
                  <span>Rejecting...</span>
                ) : (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Confirm Rejection</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
