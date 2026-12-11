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
          <div className="bg-[#161A1B]/95 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-xl border border-white/10 flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#38BAC8] animate-ping" />
              <span className="text-xs font-semibold">
                Draw a shape around the area you want to search
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelDraw}
              className="text-xs font-bold text-[#97A8AE] hover:text-white px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Top-Center Floating Pill Container: Draw Tool | Search as I move | Clear Badge */}
      {!isDrawingMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div className="bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-lg border border-[#E4DDD2] dark:border-[#2A393F] flex items-center gap-3 transition-all hover:shadow-xl">
            <button
              type="button"
              onClick={onStartDraw}
              className="group flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-all cursor-pointer text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] hover:bg-[#E7F4F5] dark:hover:bg-[#112D32] active:scale-95"
              title="Draw a custom boundary to filter listings"
            >
              <Pencil className="w-3.5 h-3.5 text-[#3E484B] dark:text-[#97A8AE] group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors" />
              <span>Draw</span>
            </button>

            <span className="text-[#E4DDD2] dark:text-[#2A393F] font-light select-none">|</span>

            <div
              onClick={() => onToggleSearchAsMapMoves(!searchAsMapMoves)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title="Automatically refresh listings when moving or zooming the map"
            >
              <div
                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                  searchAsMapMoves ? "bg-[#0D6E7A] dark:bg-[#38BAC8]" : "bg-[#E4DDD2] dark:bg-[#2A393F]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out my-auto ml-0.5 ${
                    searchAsMapMoves ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </div>
              <span className="text-xs font-semibold text-[#161A1B] dark:text-[#F2F6F7] whitespace-nowrap group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors">
                Search as I move the map
              </span>
            </div>

            {hasDrawnPolygon && (
              <>
                <span className="text-[#E4DDD2] dark:text-[#2A393F] font-light select-none">|</span>
                <button
                  type="button"
                  onClick={onClearBoundary}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0D6E7A] dark:text-[#38BAC8] bg-[#E7F4F5] dark:bg-[#112D32] border border-[#B5DCE0] dark:border-[#1F4E56] px-3 py-1 rounded-full transition-all cursor-pointer active:scale-95"
                  title="Clear active boundary polygon"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D6E7A] dark:bg-[#38BAC8]" />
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
        <div className="bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md rounded-full shadow-lg border border-[#E4DDD2] dark:border-[#2A393F] p-1 flex items-center gap-1 transition-all hover:shadow-xl">
          <button
            type="button"
            onClick={() => onMapStyleChange("streets")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
              mapStyleKey === "streets"
                ? "bg-[#161A1B] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-xs"
                : "text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]"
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
                ? "bg-[#161A1B] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-xs"
                : "text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]"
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
              ? "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] ring-2 ring-[#38BAC8]/50"
              : "bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F] hover:border-[#0D6E7A] dark:hover:border-[#38BAC8]"
          }`}
          title={is3D ? "Flatten camera to 2D" : "Tilt camera into 3D perspective"}
        >
          <Box className={`w-4 h-4 transition-transform duration-300 ${is3D ? "rotate-12 scale-110" : ""}`} />
          <span>{is3D ? "3D Active" : "3D View"}</span>
          {is3D && <span className="w-1.5 h-1.5 rounded-full bg-[#D9A760] animate-pulse ml-0.5" />}
        </button>

        {/* Vertical Control Cluster */}
        <div className="flex flex-col bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md rounded-xl shadow-md border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden divide-y divide-[#E4DDD2] dark:divide-[#2A393F]">
          <button
            type="button"
            onClick={onZoomIn}
            className="p-2.5 text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="p-2.5 text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors flex items-center justify-center cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetNorth}
            className="p-2.5 text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors flex items-center justify-center cursor-pointer"
            title={bearing !== 0 ? `Bearing: ${bearing}°. Reset North.` : "Aligned with North."}
          >
            <div
              className="w-4 h-4 flex items-center justify-center transition-transform duration-200"
              style={{ transform: `rotate(${-bearing}deg)` }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                <polygon points="12,2 16,12 12,9 8,12" fill="#CA452E" stroke="#9E3320" strokeWidth="0.5" />
                <polygon points="12,22 16,12 12,9 8,12" fill="#8A9294" stroke="#5E6668" strokeWidth="0.5" />
              </svg>
            </div>
          </button>
          <button
            type="button"
            onClick={onFitAll}
            className="p-2.5 text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors flex items-center justify-center cursor-pointer"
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
