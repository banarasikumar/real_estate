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
          <div className="bg-[#1B1618]/95 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-xl border border-white/10 flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#F43F68] animate-ping" />
              <span className="text-xs font-semibold">
                Draw a shape around the area you want to search
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelDraw}
              className="text-xs font-bold text-[#B8A7AE] hover:text-white px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Top-Center Floating Pill Container: Draw Tool | Search as I move | Clear Badge */}
      {!isDrawingMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div className="bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-lg border border-[#EAE2DA] dark:border-[#3A2F35] flex items-center gap-3 transition-all hover:shadow-xl">
            <button
              type="button"
              onClick={onStartDraw}
              className="group flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-all cursor-pointer text-[#1B1618] dark:text-[#FDF9FA] hover:text-[#D61F4C] dark:hover:text-[#F43F68] hover:bg-[#FFF0F3] dark:hover:bg-[#351722] active:scale-95"
              title="Draw a custom boundary to filter listings"
            >
              <Pencil className="w-3.5 h-3.5 text-[#6D6266] dark:text-[#B8A7AE] group-hover:text-[#D61F4C] dark:group-hover:text-[#F43F68] transition-colors" />
              <span>Draw</span>
            </button>

            <span className="text-[#EAE2DA] dark:text-[#3A2F35] font-light select-none">|</span>

            <div
              onClick={() => onToggleSearchAsMapMoves(!searchAsMapMoves)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title="Automatically refresh listings when moving or zooming the map"
            >
              <div
                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                  searchAsMapMoves ? "bg-[#D61F4C] dark:bg-[#F43F68]" : "bg-[#EAE2DA] dark:bg-[#3A2F35]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out my-auto ml-0.5 ${
                    searchAsMapMoves ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </div>
              <span className="text-xs font-semibold text-[#1B1618] dark:text-[#FDF9FA] whitespace-nowrap group-hover:text-[#D61F4C] dark:group-hover:text-[#F43F68] transition-colors">
                Search as I move the map
              </span>
            </div>

            {hasDrawnPolygon && (
              <>
                <span className="text-[#EAE2DA] dark:text-[#3A2F35] font-light select-none">|</span>
                <button
                  type="button"
                  onClick={onClearBoundary}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#D61F4C] dark:text-[#F43F68] bg-[#FFF0F3] dark:bg-[#351722] border border-[#F7C6D2] dark:border-[#5E2538] px-3 py-1 rounded-full transition-all cursor-pointer active:scale-95"
                  title="Clear active boundary polygon"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D61F4C] dark:bg-[#F43F68]" />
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
        <div className="bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur-md rounded-full shadow-lg border border-[#EAE2DA] dark:border-[#3A2F35] p-1 flex items-center gap-1 transition-all hover:shadow-xl">
          <button
            type="button"
            onClick={() => onMapStyleChange("streets")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
              mapStyleKey === "streets"
                ? "bg-[#1B1618] dark:bg-[#F43F68] text-white dark:text-white shadow-xs"
                : "text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]"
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
                ? "bg-[#1B1618] dark:bg-[#F43F68] text-white dark:text-white shadow-xs"
                : "text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]"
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
              ? "bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white ring-2 ring-[#F43F68]/50"
              : "bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur-md text-[#1B1618] dark:text-[#FDF9FA] border border-[#EAE2DA] dark:border-[#3A2F35] hover:border-[#D61F4C] dark:hover:border-[#F43F68]"
          }`}
          title={is3D ? "Flatten camera to 2D" : "Tilt camera into 3D perspective"}
        >
          <Box className={`w-4 h-4 transition-transform duration-300 ${is3D ? "rotate-12 scale-110" : ""}`} />
          <span>{is3D ? "3D Active" : "3D View"}</span>
          {is3D && <span className="w-1.5 h-1.5 rounded-full bg-[#E0B06A] animate-pulse ml-0.5" />}
        </button>

        {/* Vertical Control Cluster */}
        <div className="flex flex-col bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur-md rounded-xl shadow-md border border-[#EAE2DA] dark:border-[#3A2F35] overflow-hidden divide-y divide-[#EAE2DA] dark:divide-[#3A2F35]">
          <button
            type="button"
            onClick={onZoomIn}
            className="p-2.5 text-[#1B1618] dark:text-[#FDF9FA] hover:text-[#D61F4C] dark:hover:text-[#F43F68] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="p-2.5 text-[#1B1618] dark:text-[#FDF9FA] hover:text-[#D61F4C] dark:hover:text-[#F43F68] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetNorth}
            className="p-2.5 text-[#1B1618] dark:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors flex items-center justify-center cursor-pointer"
            title={bearing !== 0 ? `Bearing: ${bearing}°. Reset North.` : "Aligned with North."}
          >
            <div
              className="w-4 h-4 flex items-center justify-center transition-transform duration-200"
              style={{ transform: `rotate(${-bearing}deg)` }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                <polygon points="12,2 16,12 12,9 8,12" fill="#D61F4C" stroke="#AC143B" strokeWidth="0.5" />
                <polygon points="12,22 16,12 12,9 8,12" fill="#B0A4A9" stroke="#83777C" strokeWidth="0.5" />
              </svg>
            </div>
          </button>
          <button
            type="button"
            onClick={onFitAll}
            className="p-2.5 text-[#1B1618] dark:text-[#FDF9FA] hover:text-[#D61F4C] dark:hover:text-[#F43F68] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors flex items-center justify-center cursor-pointer"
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
