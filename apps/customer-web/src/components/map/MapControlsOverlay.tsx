"use client";

import React from "react";
import { Plus, Minus, Maximize2, Box, Pencil, X } from "lucide-react";
import { MapStyleKey } from "./mapboxConfig";

export interface MapControlsOverlayProps {
  mapStyleKey: MapStyleKey;
  onMapStyleChange: (key: MapStyleKey) => void;
  is3D: boolean;
  onToggle3D: () => void;
  bearing: number;
  onResetNorth: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll: () => void;
  isDrawingMode: boolean;
  onStartDraw: () => void;
  onCancelDraw: () => void;
  hasDrawnPolygon: boolean;
  onClearBoundary: () => void;
  searchAsMapMoves: boolean;
  onToggleSearchAsMapMoves: (enabled: boolean) => void;
}

export const MapControlsOverlay: React.FC<MapControlsOverlayProps> = ({
  mapStyleKey,
  onMapStyleChange,
  is3D,
  onToggle3D,
  bearing,
  onResetNorth,
  onZoomIn,
  onZoomOut,
  onFitAll,
  isDrawingMode,
  onStartDraw,
  onCancelDraw,
  hasDrawnPolygon,
  onClearBoundary,
  searchAsMapMoves,
  onToggleSearchAsMapMoves,
}) => {
  return (
    <>
      {/* Drawing Instructions Banner (Top Center while drawing) */}
      {isDrawingMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
          <div className="bg-[#1C1917]/95 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-xl border border-white/10 flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#2EC4A0] animate-ping" />
              <span className="text-xs font-semibold">
                Draw a shape around the area you want to search
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelDraw}
              className="text-xs font-bold text-[#A8A29E] hover:text-white px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Top-Center Floating Pill Container: Draw Tool | Search as I move | Clear Badge */}
      {!isDrawingMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div className="bg-white/95 dark:bg-[#181614]/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-lg border border-[#E7E5E0] dark:border-[#2E2B27] flex items-center gap-3 transition-all hover:shadow-xl">
            <button
              type="button"
              onClick={onStartDraw}
              className="group flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-all cursor-pointer text-[#1C1917] dark:text-[#F5F4F0] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0] hover:bg-[#EEF7F4] dark:hover:bg-[#132A24] active:scale-95"
              title="Draw a custom boundary to filter listings"
            >
              <Pencil className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E] group-hover:text-[#0D5C4B] dark:group-hover:text-[#2EC4A0] transition-colors" />
              <span>Draw</span>
            </button>

            <span className="text-[#E7E5E0] dark:text-[#2E2B27] font-light select-none">|</span>

            <div
              onClick={() => onToggleSearchAsMapMoves(!searchAsMapMoves)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title="Automatically refresh listings when moving or zooming the map"
            >
              <div
                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                  searchAsMapMoves ? "bg-[#0D5C4B] dark:bg-[#2EC4A0]" : "bg-[#E7E5E0] dark:bg-[#2E2B27]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out my-auto ml-0.5 ${
                    searchAsMapMoves ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </div>
              <span className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F4F0] whitespace-nowrap group-hover:text-[#0D5C4B] dark:group-hover:text-[#2EC4A0] transition-colors">
                Search as I move the map
              </span>
            </div>

            {hasDrawnPolygon && (
              <>
                <span className="text-[#E7E5E0] dark:text-[#2E2B27] font-light select-none">|</span>
                <button
                  type="button"
                  onClick={onClearBoundary}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0D5C4B] dark:text-[#2EC4A0] bg-[#EEF7F4] dark:bg-[#132A24] border border-[#CBE5DC] dark:border-[#1F4B3F] px-3 py-1 rounded-full transition-all cursor-pointer active:scale-95"
                  title="Clear active boundary polygon"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D5C4B] dark:bg-[#2EC4A0]" />
                  <span>Boundary Active</span>
                  <X className="w-3 h-3 ml-0.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top-Right: Segmented Pill [ 3D Streets | 3D Satellite ] */}
      <div className="absolute top-4 right-4 z-30 pointer-events-auto">
        <div className="bg-white/95 dark:bg-[#181614]/95 backdrop-blur-md rounded-full shadow-lg border border-[#E7E5E0] dark:border-[#2E2B27] p-1 flex items-center gap-1 transition-all hover:shadow-xl">
          <button
            type="button"
            onClick={() => onMapStyleChange("streets")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
              mapStyleKey === "streets"
                ? "bg-[#1C1917] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] shadow-xs"
                : "text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0]"
            }`}
            title="Mapbox Standard 3D Streets"
          >
            <span>🗺️</span>
            <span className="hidden sm:inline">3D Streets</span>
          </button>
          <button
            type="button"
            onClick={() => onMapStyleChange("satellite")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
              mapStyleKey === "satellite"
                ? "bg-[#1C1917] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] shadow-xs"
                : "text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0]"
            }`}
            title="Mapbox Standard 3D Satellite"
          >
            <span>🛰️</span>
            <span className="hidden sm:inline">3D Satellite</span>
          </button>
        </div>
      </div>

      {/* Floating HUD on Right */}
      <div className="absolute top-16 right-4 flex flex-col items-end gap-2.5 z-30 pointer-events-auto">
        <button
          type="button"
          onClick={onToggle3D}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold tracking-tight transition-all duration-300 shadow-md cursor-pointer select-none active:scale-95 ${
            is3D
              ? "bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] ring-2 ring-[#2EC4A0]/50"
              : "bg-white/95 dark:bg-[#181614]/95 backdrop-blur-md text-[#1C1917] dark:text-[#F5F4F0] border border-[#E7E5E0] dark:border-[#2E2B27] hover:border-[#0D5C4B] dark:hover:border-[#2EC4A0]"
          }`}
          title={is3D ? "Flatten camera to 2D" : "Tilt camera into 3D perspective"}
        >
          <Box className={`w-4 h-4 transition-transform duration-300 ${is3D ? "rotate-12 scale-110" : ""}`} />
          <span>{is3D ? "3D Active" : "3D View"}</span>
          {is3D && <span className="w-1.5 h-1.5 rounded-full bg-[#D6B074] animate-pulse ml-0.5" />}
        </button>

        {/* Vertical Control Cluster */}
        <div className="flex flex-col bg-white/95 dark:bg-[#181614]/95 backdrop-blur-md rounded-xl shadow-md border border-[#E7E5E0] dark:border-[#2E2B27] overflow-hidden divide-y divide-[#E7E5E0] dark:divide-[#2E2B27]">
          <button
            type="button"
            onClick={onZoomIn}
            className="p-2.5 text-[#1C1917] dark:text-[#F5F4F0] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="p-2.5 text-[#1C1917] dark:text-[#F5F4F0] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetNorth}
            className="p-2.5 text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors flex items-center justify-center cursor-pointer"
            title={bearing !== 0 ? `Bearing: ${bearing}°. Reset North.` : "Aligned with North."}
          >
            <div
              className="w-4 h-4 flex items-center justify-center transition-transform duration-200"
              style={{ transform: `rotate(${-bearing}deg)` }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                <polygon points="12,2 16,12 12,9 8,12" fill="#0D5C4B" stroke="#084235" strokeWidth="0.5" />
                <polygon points="12,22 16,12 12,9 8,12" fill="#A8A29E" stroke="#78716C" strokeWidth="0.5" />
              </svg>
            </div>
          </button>
          <button
            type="button"
            onClick={onFitAll}
            className="p-2.5 text-[#1C1917] dark:text-[#F5F4F0] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors flex items-center justify-center cursor-pointer"
            title="Fit all property markers in viewport"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
};

export default MapControlsOverlay;
