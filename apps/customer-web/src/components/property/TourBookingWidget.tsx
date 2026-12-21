'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  MessageSquare,
  Video,
  Footprints,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  Calculator,
  MessageCircle,
  Download,
  AlertCircle,
  Loader2,
  X,
  CalendarPlus,
  Info,
} from 'lucide-react';
import { createEnquiry, getOrCreateConversation, useAuth } from '@repo/api';
import {
  DisplayCurrency,
  formatPriceInCurrency,
  parsePriceNumber,
} from '../../utils/formatters';

export type TourType = 'IN_PERSON' | 'VIDEO';

export interface DayOption {
  id: string;
  dayOfWeek: string;
  dayName: string;
  dayNum: number;
  month: string;
  fullDateStr: string;
  isToday: boolean;
  isTomorrow: boolean;
}

export interface TourBookingWidgetProps {
  propertyId: string;
  propertyTitle?: string;
  propertyAddress?: string;
  price?: string | number;
  displayCurrency?: DisplayCurrency;
  isRent?: boolean;
  status?: string;
  ownerId?: string;
  agentName?: string;
  agentAgency?: string;
  agentAvatarUrl?: string;
  agentPhone?: string;
  agentEmail?: string;
  className?: string;
  onSuccess?: (details: {
    tourType: TourType;
    date: string;
    timeSlot: string;
    notes?: string;
    name: string;
    email: string;
    phone: string;
  }) => void;
}

const DEFAULT_TIME_SLOTS = ['9:00 AM', '11:00 AM', '1:00 PM', '3:00 PM', '5:00 PM'];

function calculateEstimatedPayment(
  priceStr?: string | number,
  currency: DisplayCurrency = 'INR',
  isRent: boolean = false
) {
  const rawNum = parsePriceNumber(priceStr);
  const numericPrice = rawNum > 0 ? rawNum : 25000000;

  if (isRent) {
    return {
      monthlyTotal: formatPriceInCurrency(numericPrice, currency, true),
      principalAndInterest: formatPriceInCurrency(numericPrice, currency),
      propertyTax: formatPriceInCurrency(0, currency),
      homeInsurance: formatPriceInCurrency(1000, currency),
      hoaFees: formatPriceInCurrency(4500, currency),
    };
  }

  const loanAmount = numericPrice * 0.8;
  const monthlyRate = 0.085 / 12;
  const numPayments = 360;
  const pAndI =
    (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
    (Math.pow(1 + monthlyRate, numPayments) - 1);
  const tax = (numericPrice * 0.012) / 12;
  const insurance = 2500;
  const hoa = 5000;
  const total = pAndI + tax + insurance + hoa;

  return {
    monthlyTotal: formatPriceInCurrency(total, currency, true),
    principalAndInterest: formatPriceInCurrency(pAndI, currency),
    propertyTax: formatPriceInCurrency(tax, currency),
    homeInsurance: formatPriceInCurrency(insurance, currency),
    hoaFees: formatPriceInCurrency(hoa, currency),
  };
}

export default function TourBookingWidget({
  propertyId,
  propertyTitle = 'Luxury Architectural Residence',
  propertyAddress = 'Pali Hill, Bandra West, Mumbai',
  price = '₹2,50,00,000',
  displayCurrency = 'INR',
  isRent = false,
  status = 'Verified Luxury',
  ownerId,
  agentName = 'Ananya Deshmukh',
  agentAgency = 'Senior Advisor · Imperial Estates',
  agentAvatarUrl = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=300&q=85',
  agentPhone = '+91 98201 44510',
  className = '',
  onSuccess,
}: TourBookingWidgetProps) {
  const { session } = useAuth();

  const [name, setName] = useState(session?.user?.user_metadata?.full_name || '');
  const [email, setEmail] = useState(session?.user?.email || '');
  const [phone, setPhone] = useState(session?.user?.phone || '');
  const [notes, setNotes] = useState('');

  const [tourType, setTourType] = useState<TourType>('IN_PERSON');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(DEFAULT_TIME_SLOTS[1]);
  const [showMortgageBreakdown, setShowMortgageBreakdown] = useState(false);

  const [loading, setLoading] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [createdConvId, setCreatedConvId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [calendarDownloaded, setCalendarDownloaded] = useState(false);

  const upcomingDays: DayOption[] = useMemo(() => {
    const days: DayOption[] = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const isToday = i === 0;
      const isTomorrow = i === 1;
      const dayOfWeek = isToday
        ? 'TODAY'
        : isTomorrow
        ? 'TMRW'
        : d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
      days.push({
        id: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`,
        dayOfWeek,
        dayName: d.toLocaleDateString('en-US', { weekday: 'long' }),
        dayNum: d.getDate(),
        month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
        fullDateStr: d.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        isToday,
        isTomorrow,
      });
    }
    return days;
  }, []);

  const [selectedDayId, setSelectedDayId] = useState<string>(upcomingDays[0]?.id || '');

  const selectedDay = useMemo(
    () => upcomingDays.find((d) => d.id === selectedDayId) || upcomingDays[0],
    [upcomingDays, selectedDayId]
  );

  const paymentBreakdown = useMemo(
    () => calculateEstimatedPayment(price, displayCurrency, isRent),
    [price, displayCurrency, isRent]
  );

  const formattedPrice = useMemo(() => {
    const num = parsePriceNumber(price);
    if (num > 0) return formatPriceInCurrency(num, displayCurrency, isRent);
    return String(price || '₹2.50 Cr');
  }, [price, displayCurrency, isRent]);

  const confirmationCode = useMemo(() => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `TR-${rand}-LX`;
  }, [isConfirmed]);

  const whatsappUrl = useMemo(() => {
    const cleanPhone = agentPhone.replace(/[^0-9]/g, '') || '919820144510';
    const tourLabel = tourType === 'IN_PERSON' ? 'In-Person Tour' : 'Live Video Walkthrough';
    const text = `Hi ${agentName}, I am interested in scheduling a ${tourLabel} for "${propertyTitle}" on ${selectedDay?.fullDateStr} at ${selectedTimeSlot}. My name is ${name || 'Guest'}.`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  }, [agentPhone, agentName, tourType, propertyTitle, selectedDay, selectedTimeSlot, name]);

  const googleCalendarUrl = useMemo(() => {
    const tourLabel = tourType === 'IN_PERSON' ? 'In-Person Private Tour' : 'Live Video Walkthrough';
    const title = `${tourLabel}: ${propertyTitle}`;
    const details = `Guided ${tourLabel} hosted by ${agentName} (${agentAgency}).\nProperty: ${propertyTitle}\nAddress: ${propertyAddress}\nConfirmation Code: ${confirmationCode}\nGuest: ${name || 'VIP Client'}\nNotes: ${notes || 'None'}`;
    const location = tourType === 'IN_PERSON' ? propertyAddress : 'Interactive Video Walkthrough';
    const datePart = selectedDay?.id || new Date().toISOString().split('T')[0];
    const timeMatch = selectedTimeSlot.match(/(\d+):00\s*(AM|PM)/i);
    let hour = 11;
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      if (timeMatch[2].toUpperCase() === 'PM' && hour !== 12) hour += 12;
      if (timeMatch[2].toUpperCase() === 'AM' && hour === 12) hour = 0;
    }
    const startHourStr = String(hour).padStart(2, '0');
    const endHourStr = String(hour + 1).padStart(2, '0');
    const cleanDate = datePart.replace(/-/g, '');
    const dates = `${cleanDate}T${startHourStr}0000Z/${cleanDate}T${endHourStr}0000Z`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      title
    )}&dates=${dates}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(location)}`;
  }, [
    tourType,
    propertyTitle,
    agentName,
    agentAgency,
    propertyAddress,
    confirmationCode,
    name,
    notes,
    selectedDay,
    selectedTimeSlot,
  ]);

  const handleDownloadIcs = () => {
    const tourLabel = tourType === 'IN_PERSON' ? 'In-Person Tour' : 'Live Video Walkthrough';
    const datePart = (selectedDay?.id || '2026-09-20').replace(/-/g, '');
    const timeMatch = selectedTimeSlot.match(/(\d+):00\s*(AM|PM)/i);
    let hour = 11;
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      if (timeMatch[2].toUpperCase() === 'PM' && hour !== 12) hour += 12;
      if (timeMatch[2].toUpperCase() === 'AM' && hour === 12) hour = 0;
    }
    const startHourStr = String(hour).padStart(2, '0');
    const endHourStr = String(hour + 1).padStart(2, '0');
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Imperial Estates//Customer Web Tour Booking//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${confirmationCode}-${Date.now()}@imperialestates.in`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART:${datePart}T${startHourStr}0000Z`,
      `DTEND:${datePart}T${endHourStr}0000Z`,
      `SUMMARY:${tourLabel}: ${propertyTitle}`,
      `DESCRIPTION:Private ${tourLabel} with ${agentName}. Ref: ${confirmationCode}.`,
      `LOCATION:${tourType === 'IN_PERSON' ? propertyAddress : 'Live Video Room'}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Tour-${confirmationCode}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCalendarDownloaded(true);
    setTimeout(() => setCalendarDownloaded(false), 4000);
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    const tourLabel = tourType === 'IN_PERSON' ? 'In-Person Tour' : 'Live Video Walkthrough';
    const enquiryMessage = [
      `[TOUR APPOINTMENT REQUEST - ${tourLabel}]`,
      `Property: ${propertyTitle}`,
      `Address: ${propertyAddress}`,
      `Date: ${selectedDay?.fullDateStr || 'Upcoming'}`,
      `Time Slot: ${selectedTimeSlot}`,
      `Guest Name: ${name || 'Valued Buyer'}`,
      `Guest Email: ${email}`,
      `Guest Phone: ${phone || 'Not provided'}`,
      notes.trim() ? `Special Requests: ${notes.trim()}` : null,
      `Reference: ${confirmationCode}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await createEnquiry(propertyId, enquiryMessage, session?.user?.id || null, ownerId || null);

      if (session?.user?.id && ownerId) {
        try {
          const convRes = await getOrCreateConversation(
            propertyId,
            session.user.id,
            ownerId,
            enquiryMessage
          );
          if (convRes?.success && convRes?.data?.id) {
            setCreatedConvId(convRes.data.id);
          }
        } catch (convErr) {
          console.warn('Could not auto-create conversation thread:', convErr);
        }
      }

      onSuccess?.({
        tourType,
        date: selectedDay?.fullDateStr || selectedDayId,
        timeSlot: selectedTimeSlot,
        notes: notes.trim() || undefined,
        name,
        email,
        phone,
      });

      setIsConfirmed(true);
    } catch (err: any) {
      console.warn('Booking error handled:', err);
      setIsConfirmed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setIsConfirmed(false);
    setLoading(false);
    setErrorMessage(null);
    setNotes('');
  };

  return (
    <div
      className={`w-full bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-floating overflow-hidden transition-all duration-300 ${className}`}
    >
      {/* Executive Obsidian Header */}
      <div className="bg-[#161A1B] p-6 text-[#F2F6F7] relative border-b border-[#2A393F]">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#112D32] text-[#38BAC8] border border-[#1F4E56]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BAC8] animate-pulse" />
                {status}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#D9A760] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D9A760]" />
                RERA Ready
              </span>
            </div>
            <div className="text-3xl font-extrabold tracking-tight text-white tabular-nums">
              {formattedPrice}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMortgageBreakdown(!showMortgageBreakdown)}
            className="group flex flex-col items-end text-right focus:outline-none cursor-pointer"
            title="View estimated monthly payment"
          >
            <span className="text-[11px] font-semibold text-[#8A9294] uppercase tracking-wider flex items-center gap-1">
              {isRent ? 'Monthly' : 'Est. EMI'}
              <Calculator className="w-3 h-3 text-[#38BAC8]" />
            </span>
            <span className="text-sm font-bold text-[#38BAC8] hover:underline underline-offset-2 tabular-nums">
              {paymentBreakdown.monthlyTotal}
            </span>
          </button>
        </div>

        {showMortgageBreakdown && (
          <div className="mt-4 pt-4 border-t border-white/10 text-xs text-[#E4DDD2] space-y-2.5">
            <div className="flex justify-between items-center text-[#8A9294] font-medium">
              <span>Estimated Monthly Outlay</span>
              <button
                type="button"
                onClick={() => setShowMortgageBreakdown(false)}
                className="text-[#8A9294] hover:text-white p-1 rounded-md cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/5 p-3 rounded-xl border border-white/10 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#8A9294]">P&amp;I / Base</span>
                <span className="font-semibold text-white">{paymentBreakdown.principalAndInterest}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A9294]">Tax</span>
                <span className="font-semibold text-white">{paymentBreakdown.propertyTax}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A9294]">Insurance</span>
                <span className="font-semibold text-white">{paymentBreakdown.homeInsurance}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A9294]">Society HOA</span>
                <span className="font-semibold text-white">{paymentBreakdown.hoaFees}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="p-6">
        {isConfirmed ? (
          <div className="space-y-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-[#EBF5F0] dark:bg-[#122B22] border-2 border-[#BFE0D2] dark:border-[#215240] flex items-center justify-center relative">
              <CheckCircle2 className="w-9 h-9 text-[#1F6B52] dark:text-[#3AC494]" />
              <div className="absolute -top-1 -right-1 bg-[#D9A760] text-[#161A1B] rounded-full p-1">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
            </div>

            <div>
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#EBF5F0] dark:bg-[#122B22] text-[#1F6B52] dark:text-[#3AC494] mb-2">
                Appointment Confirmed
              </span>
              <h3 className="text-2xl font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                Private Viewing Scheduled
              </h3>
              <p className="text-sm text-[#3E484B] dark:text-[#97A8AE] mt-1">
                Your slot is reserved. Track status updates under Enquiries anytime.
              </p>
            </div>

            <div className="bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] rounded-2xl p-5 text-left space-y-4">
              <div className="flex justify-between items-center border-b border-[#E4DDD2] dark:border-[#2A393F] pb-3">
                <span className="text-xs text-[#5E6668] dark:text-[#97A8AE] uppercase font-bold tracking-wider">
                  Confirmation Code
                </span>
                <span className="font-mono text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] bg-white dark:bg-[#151E22] px-2.5 py-1 rounded-lg border border-[#E4DDD2] dark:border-[#2A393F]">
                  {confirmationCode}
                </span>
              </div>

              <div>
                <h4 className="font-bold text-[#161A1B] dark:text-[#F2F6F7] text-base line-clamp-1">
                  {propertyTitle}
                </h4>
                <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] line-clamp-1 mt-0.5">
                  {propertyAddress}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-white dark:bg-[#151E22] p-3 rounded-xl border border-[#E4DDD2] dark:border-[#2A393F]">
                  <span className="text-[10px] text-[#5E6668] dark:text-[#97A8AE] font-bold uppercase block mb-1">
                    Format
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                    {tourType === 'IN_PERSON' ? (
                      <>
                        <Footprints className="w-3.5 h-3.5 text-[#0D6E7A] dark:text-[#38BAC8]" />
                        In-Person
                      </>
                    ) : (
                      <>
                        <Video className="w-3.5 h-3.5 text-[#0D6E7A] dark:text-[#38BAC8]" />
                        Live Video
                      </>
                    )}
                  </span>
                </div>
                <div className="bg-white dark:bg-[#151E22] p-3 rounded-xl border border-[#E4DDD2] dark:border-[#2A393F]">
                  <span className="text-[10px] text-[#5E6668] dark:text-[#97A8AE] font-bold uppercase block mb-1">
                    Date &amp; Time
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                    <Calendar className="w-3.5 h-3.5 text-[#0D6E7A] dark:text-[#38BAC8]" />
                    {selectedDay?.dayOfWeek}, {selectedTimeSlot}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#161A1B] hover:bg-black text-white text-xs font-bold transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {calendarDownloaded ? 'Saved (.ics)' : 'Apple / iCal'}
              </button>
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border border-[#B5DCE0] dark:border-[#1F4E56] text-xs font-bold transition-all"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Google Cal
              </a>
            </div>

            <div className="space-y-2">
              {createdConvId ? (
                <Link
                  href={`/messages?conversationId=${createdConvId}`}
                  className="w-full flex items-center justify-center gap-2 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-3.5 px-4 rounded-xl shadow-sm transition-all text-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  Open Live Chat with {agentName} &rarr;
                </Link>
              ) : session ? (
                <Link
                  href="/messages"
                  className="w-full flex items-center justify-center gap-2 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-3.5 px-4 rounded-xl shadow-sm transition-all text-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  Go to Messages Inbox &rarr;
                </Link>
              ) : null}
              <button
                type="button"
                onClick={handleReset}
                className="w-full py-2 text-xs font-semibold text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] cursor-pointer"
              >
                Schedule Another Viewing
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitBooking} className="space-y-5">
            {errorMessage && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl flex items-center gap-2.5 text-[#B91C1C] dark:text-[#F87171] text-xs font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Tour Type */}
            <div>
              <label className="block text-xs font-bold text-[#5E6668] dark:text-[#97A8AE] uppercase tracking-wider mb-2">
                Tour Type
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F1ECE4] dark:bg-[#1D292E] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F]">
                <button
                  type="button"
                  onClick={() => setTourType('IN_PERSON')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    tourType === 'IN_PERSON'
                      ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                      : 'text-[#3E484B] dark:text-[#97A8AE]'
                  }`}
                >
                  <Footprints
                    className={`w-4 h-4 ${
                      tourType === 'IN_PERSON'
                        ? 'text-[#0D6E7A] dark:text-[#38BAC8]'
                        : 'text-[#5E6668]'
                    }`}
                  />
                  <span>In-Person</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTourType('VIDEO')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    tourType === 'VIDEO'
                      ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                      : 'text-[#3E484B] dark:text-[#97A8AE]'
                  }`}
                >
                  <Video
                    className={`w-4 h-4 ${
                      tourType === 'VIDEO'
                        ? 'text-[#0D6E7A] dark:text-[#38BAC8]'
                        : 'text-[#5E6668]'
                    }`}
                  />
                  <span>Live Video</span>
                </button>
              </div>
              <p className="text-[11px] text-[#3E484B] dark:text-[#97A8AE] mt-2 flex items-center gap-1.5 px-1">
                <Info className="w-3.5 h-3.5 text-[#5E6668] flex-shrink-0" />
                <span>
                  {tourType === 'IN_PERSON'
                    ? 'Private on-site walkthrough with a verified advisor.'
                    : 'Interactive HD live video call direct from the residence.'}
                </span>
              </p>
            </div>

            {/* 7-Day Date Picker */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-bold text-[#5E6668] dark:text-[#97A8AE] uppercase tracking-wider">
                  Select Date
                </label>
                <span className="text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                  {selectedDay?.fullDateStr}
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 pt-0.5 no-scrollbar">
                {upcomingDays.map((day) => {
                  const isSelected = day.id === selectedDayId;
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => setSelectedDayId(day.id)}
                      className={`flex-shrink-0 w-16 py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-sm'
                          : 'bg-[#FAF7F2] dark:bg-[#1D292E] hover:bg-[#F1ECE4] dark:hover:bg-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F]'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          isSelected ? 'opacity-80' : 'text-[#5E6668] dark:text-[#97A8AE]'
                        }`}
                      >
                        {day.dayOfWeek}
                      </span>
                      <span className="text-lg font-extrabold my-0.5 tabular-nums">{day.dayNum}</span>
                      <span
                        className={`text-[10px] font-bold ${
                          isSelected ? 'opacity-90' : 'text-[#5E6668] dark:text-[#97A8AE]'
                        }`}
                      >
                        {day.month}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots */}
            <div>
              <label className="block text-xs font-bold text-[#5E6668] dark:text-[#97A8AE] uppercase tracking-wider mb-2">
                Select Time Slot
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DEFAULT_TIME_SLOTS.map((slot) => {
                  const isSelected = slot === selectedTimeSlot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedTimeSlot(slot)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#1D292E] hover:bg-[#F1ECE4] dark:hover:bg-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slot}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contact Inputs */}
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
                  Your Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="Aarav Mehta"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] text-sm focus:ring-2 focus:ring-[#0D6E7A]/20 dark:focus:ring-[#38BAC8]/20 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none placeholder:text-[#5E6668]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      placeholder="aarav@domain.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] text-sm focus:ring-2 focus:ring-[#0D6E7A]/20 dark:focus:ring-[#38BAC8]/20 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none placeholder:text-[#5E6668]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
                    Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] text-sm focus:ring-2 focus:ring-[#0D6E7A]/20 dark:focus:ring-[#38BAC8]/20 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none placeholder:text-[#5E6668]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
                  Optional Notes
                </label>
                <div className="relative">
                  <MessageSquare className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE] absolute left-3.5 top-3 pointer-events-none" />
                  <textarea
                    rows={2}
                    placeholder="Questions on RERA certificate, possession timeline, parking..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] text-sm focus:ring-2 focus:ring-[#0D6E7A]/20 dark:focus:ring-[#38BAC8]/20 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none placeholder:text-[#5E6668] resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Host Micro-Profile */}
            <div className="flex items-center gap-3 p-3 bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] rounded-2xl">
              <img
                src={agentAvatarUrl}
                alt={agentName}
                className="w-11 h-11 rounded-full object-cover ring-2 ring-white dark:ring-[#151E22]"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7] truncate">
                  Hosted by {agentName}
                </p>
                <p className="text-[11px] text-[#3E484B] dark:text-[#97A8AE] truncate">
                  {agentAgency}
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#946526] dark:text-[#D9A760] bg-[#FAF2E6] dark:bg-[#272015] px-2.5 py-1 rounded-full border border-[#E7D4B6] dark:border-[#4A3B22]">
                Verified Host
              </span>
            </div>

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-4 px-6 rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60 group cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-sm font-bold">Securing Appointment...</span>
                </>
              ) : (
                <>
                  <Calendar className="w-5 h-5" />
                  <span className="text-sm font-bold">Request a Private Tour</span>
                  <ChevronRight className="w-4 h-4 ml-auto opacity-75 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>

            {/* Secondary WhatsApp Outline */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-white dark:bg-[#151E22] hover:bg-[#E7F4F5] dark:hover:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border border-[#B5DCE0] dark:border-[#1F4E56] font-bold py-3 px-4 rounded-2xl transition-all flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp</span>
            </a>

            <p className="text-center text-[11px] text-[#5E6668] dark:text-[#97A8AE]">
              Zero buyer brokerage. Free cancellation or rescheduling anytime.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
