import React, { useEffect, useState } from 'react';
import {
  Camera,
  LayoutGrid,
  MapPin,
  Music,
  Navigation,
  Phone,
  Plus,
  Radio,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';

interface CarApp {
  name: string;
  icon: React.ElementType;
  color: string;
  url: string;
}

const CAR_APPS: CarApp[] = [
  { name: 'Google Maps', icon: Navigation, color: 'bg-emerald-500', url: 'https://maps.google.com' },
  { name: 'Spotify', icon: Music, color: 'bg-green-500', url: 'https://open.spotify.com' },
  { name: 'YouTube Music', icon: Radio, color: 'bg-red-500', url: 'https://music.youtube.com' },
  { name: 'FM Radio', icon: Radio, color: 'bg-amber-500', url: 'intent:#Intent;action=android.intent.action.MAIN;end' },
  { name: 'Dashcam', icon: Camera, color: 'bg-sky-500', url: 'intent:#Intent;action=android.media.action.VIDEO_CAMERA;end' },
  { name: 'Equalizer', icon: Sliders, color: 'bg-purple-500', url: 'intent:#Intent;action=android.media.action.DISPLAY_AUDIO_EFFECT_CONTROL_PANEL;end' },
  { name: 'BT Phone', icon: Phone, color: 'bg-blue-500', url: 'tel:' },
  { name: 'Waze', icon: MapPin, color: 'bg-cyan-500', url: 'https://waze.com/ul' },
];

export const AppDrawerPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);

  return (
    <div className="w-[360px] p-5 rounded-3xl bg-[#111419]/92 border border-white/15 backdrop-blur-2xl shadow-2xl text-white space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
          <LayoutGrid size={16} className="text-sky-400" />
          <span>CAR APPS</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {CAR_APPS.map(({ name, icon: Icon, color, url }) => (
          <button
            key={name}
            onClick={() => window.open(url, '_blank')}
            className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-white/10 transition-all cursor-pointer group"
          >
            <div
              className={`w-12 h-12 rounded-2xl ${color} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
            >
              <Icon size={22} className="text-white" />
            </div>
            <span className="text-[10px] text-slate-200 text-center leading-tight">{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

interface SavedPlace {
  id: string;
  label: string;
  query: string;
}

const DEFAULT_PLACES: SavedPlace[] = [
  { id: '1', label: 'Home (Rikillagaskada)', query: 'Rikillagaskada, Sri Lanka' },
  { id: '2', label: 'Kandy City', query: 'Kandy City Center' },
  { id: '3', label: 'Nearest Fuel Shed', query: 'petrol station near me' },
  { id: '4', label: 'Peradeniya', query: 'Peradeniya, Kandy' },
];

export const NavHubPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const [places, setPlaces] = useState<SavedPlace[]>(() => {
    try {
      const raw = localStorage.getItem('allion_nav_places_v1');
      return raw ? JSON.parse(raw) : DEFAULT_PLACES;
    } catch {
      return DEFAULT_PLACES;
    }
  });
  const [newName, setNewName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('allion_nav_places_v1', JSON.stringify(places));
    } catch {}
  }, [places]);

  const addPlace = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setPlaces((p) => [...p, { id: String(Date.now()), label: trimmed, query: trimmed }]);
    setNewName('');
  };

  const removePlace = (id: string) => {
    setPlaces((p) => p.filter((x) => x.id !== id));
  };

  return (
    <div className="w-[350px] max-h-[78vh] overflow-y-auto p-5 rounded-3xl bg-[#111419]/92 border border-white/15 backdrop-blur-2xl shadow-2xl text-white space-y-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
          <Navigation size={16} className="text-emerald-400" />
          <span>SAVED DESTINATIONS</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      {/* Add New Destination */}
      <div className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPlace()}
          placeholder="Add place (e.g. Colombo)..."
          className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-emerald-400"
        />
        <button
          onClick={addPlace}
          className="px-3 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/40 text-emerald-300 cursor-pointer"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Saved Places List */}
      <div className="space-y-2">
        {places.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/10 border border-white/10 transition-colors"
          >
            <button
              onClick={() =>
                window.open(
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.query)}`,
                  '_blank'
                )
              }
              className="flex-1 flex items-center gap-2.5 text-left text-xs font-semibold cursor-pointer"
            >
              <MapPin size={15} className="text-emerald-400 shrink-0" />
              <span className="truncate">{p.label}</span>
            </button>
            <button
              onClick={() => removePlace(p.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 cursor-pointer"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};