"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, getSavedProperties } from "@repo/api";
import { MapPin, Bed, Bath, Square, Heart } from "lucide-react";
import SafeImage from "../../components/SafeImage";
import SavePropertyButton from "../../components/SavePropertyButton";
import { formatPricePill } from "../../utils/formatters";

export default function SavedPropertiesPage() {
  const { session } = useAuth();
  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSaved = async () => {
      if (session?.user?.id) {
        try {
          const saved = await getSavedProperties(session.user.id);
          setProperties(saved);
        } catch (error) {
          console.error("Failed to fetch saved properties:", error);
        }
      }
      setLoading(false);
    };

    fetchSaved();
  }, [session]);

  if (loading) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#D61F4C] dark:border-[#F43F68] border-t-transparent rounded-full animate-spin" />
          <div className="text-sm font-medium text-[#6D6266] dark:text-[#B8A7AE]">
            Loading your saved properties...
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] flex items-center justify-center mb-4">
          <Heart className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA] mb-2">
          Sign in to view saved properties
        </h2>
        <p className="text-[#6D6266] dark:text-[#B8A7AE] mb-6 text-sm max-w-sm">
          Create an account or log in to shortlist favorite residences and compare prices.
        </p>
        <Link
          href="/login"
          className="bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] text-white dark:text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-sm"
        >
          Login to your account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex-1 container mx-auto px-4 py-12 max-w-7xl">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#B5813C] dark:text-[#E0B06A]">
          Shortlist
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-[#1B1618] dark:text-[#FDF9FA] mt-1">
          Saved Properties
        </h1>
        <p className="mt-1 text-sm text-[#6D6266] dark:text-[#B8A7AE]">
          Your curated collection of favorite homes.
        </p>
      </div>

      {properties.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-[#1C171A] rounded-3xl border border-[#EAE2DA] dark:border-[#3A2F35] shadow-card">
          <Heart className="w-12 h-12 text-[#B0A4A9] mx-auto mb-4" />
          <h3 className="text-xl font-bold text-[#1B1618] dark:text-[#FDF9FA] mb-2">
            No saved properties yet
          </h3>
          <p className="text-[#6D6266] dark:text-[#B8A7AE] mb-6 text-sm">
            Start exploring and tap the heart on homes you want to revisit.
          </p>
          <Link
            href="/search"
            className="inline-flex bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] text-white dark:text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-sm"
          >
            Browse Properties
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property: any) => (
            <div
              key={property.id}
              className="group flex flex-col bg-white dark:bg-[#1C171A] rounded-3xl border border-[#EAE2DA] dark:border-[#3A2F35] overflow-hidden shadow-card hover:shadow-floating transition-all"
            >
              <div className="relative h-64 overflow-hidden bg-[#F5EFEA] dark:bg-[#261F23]">
                <Link href={`/property/${property.id}`} className="block w-full h-full">
                  <SafeImage
                    src={
                      property.property_media?.[0]?.url ||
                      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80"
                    }
                    alt={property.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </Link>
                <div className="absolute top-4 right-4 z-10">
                  <SavePropertyButton propertyId={property.id} compact />
                </div>
                <div className="absolute bottom-4 left-4 bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur px-3.5 py-1.5 rounded-xl shadow-sm border border-[#EAE2DA] dark:border-[#3A2F35]">
                  <span className="font-extrabold text-[#1B1618] dark:text-[#FDF9FA] text-base tabular-nums">
                    {formatPricePill(property.price)}
                  </span>
                </div>
              </div>

              <Link href={`/property/${property.id}`} className="p-5 flex flex-col flex-1">
                <h3 className="font-bold text-lg text-[#1B1618] dark:text-[#FDF9FA] mb-1 line-clamp-1 group-hover:text-[#D61F4C] dark:group-hover:text-[#F43F68] transition-colors">
                  {property.title}
                </h3>
                <div className="flex items-center text-[#6D6266] dark:text-[#B8A7AE] text-sm mb-4">
                  <MapPin className="w-4 h-4 mr-1 flex-shrink-0 text-[#83777C]" />
                  <span className="truncate">{property.address || "Address not specified"}</span>
                </div>

                <div className="mt-auto grid grid-cols-3 gap-4 pt-4 border-t border-[#EAE2DA] dark:border-[#3A2F35]">
                  <div className="flex items-center gap-2 text-[#1B1618] dark:text-[#FDF9FA] text-sm">
                    <Bed className="w-4 h-4 text-[#83777C] dark:text-[#B8A7AE]" />
                    <span>{property.bedrooms || "-"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#1B1618] dark:text-[#FDF9FA] text-sm">
                    <Bath className="w-4 h-4 text-[#83777C] dark:text-[#B8A7AE]" />
                    <span>{property.bathrooms || "-"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#1B1618] dark:text-[#FDF9FA] text-sm">
                    <Square className="w-4 h-4 text-[#83777C] dark:text-[#B8A7AE]" />
                    <span>{property.area_sqft || "-"} sqft</span>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
