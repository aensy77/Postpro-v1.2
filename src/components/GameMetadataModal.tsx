import React, { useState } from 'react';
import type { ImportedGameItem, UserConfig } from '../types';
import {
  fetchGameMetadataWithFallback,
  fetchIgdbGameMetadata,
  fetchRawgGameMetadata,
  fetchTheGamesDbGameMetadata,
  verifyGameMetadataCompleteness,
} from '../utils/apiClient';

interface GameMetadataModalProps {
  open: boolean;
  onClose: () => void;
  config: UserConfig;
  onInsertGameBbCode: (bbCodeSnippet: string, variablesMap: Record<string, string>) => void;
  onRecordImportedGames?: (games: ImportedGameItem[]) => void;
  onOpenGameDashboard?: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export type GamePlatformCategory = 'pc' | 'playstation' | 'xbox' | 'emulator' | 'nintendo';

export const GameMetadataModal: React.FC<GameMetadataModalProps> = ({
  open,
  onClose,
  config,
  onInsertGameBbCode,
  onRecordImportedGames,
  onOpenGameDashboard,
  onToast,
}) => {
  const [gameTitle, setGameTitle] = useState('');
  const [gameYear, setGameYear] = useState('2024');
  const [developer, setDeveloper] = useState('');
  const [genre, setGenre] = useState('Acción / Aventura');
  const [platformCategory, setPlatformCategory] = useState<GamePlatformCategory>('pc');
  const [subPlatform, setSubPlatform] = useState('Windows 10 / 11 (PC)');
  const [requiresHack, setRequiresHack] = useState(false);
  const [hackDetails, setHackDetails] = useState('No requiere / Versión libre');
  const [minReqs, setMinReqs] = useState('OS: Windows 10 64-bit | RAM: 8 GB | GPU: GTX 1060 6GB');
  const [recReqs, setRecReqs] = useState('OS: Windows 11 64-bit | RAM: 16 GB | GPU: RTX 3060 12GB');
  const [coverUrl, setCoverUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [selectedApiProvider, setSelectedApiProvider] = useState<
    'thegamesdb' | 'igdb' | 'rawg' | 'mobygames' | 'steamgriddb'
  >('thegamesdb');
  const [artworkProvider, setArtworkProvider] = useState<'thegamesdb' | 'rawg' | 'igdb'>(
    config.preferredGameArtworkProvider || 'thegamesdb'
  );
  const [isSearchingApi, setIsSearchingApi] = useState(false);
  const [apiSearchResults, setApiSearchResults] = useState<
    Array<{
      name: string;
      year: string;
      cover: string;
      logo?: string;
      banner?: string;
      platform: string;
      reqs?: string;
      developer?: string;
      genre?: string;
    }>
  >([]);

  if (!open) return null;

  const handleLiveApiSearch = async () => {
    if (!gameTitle.trim()) {
      onToast('Escribe el nombre del videojuego para buscar en TheGamesDB y proveedores...', 'warning');
      return;
    }
    setIsSearchingApi(true);
    setApiSearchResults([]);

    try {
      let res =
        selectedApiProvider === 'thegamesdb'
          ? await fetchTheGamesDbGameMetadata(gameTitle.trim(), config.thegamesdbApiKey)
          : selectedApiProvider === 'rawg'
          ? await fetchRawgGameMetadata(gameTitle.trim(), config.imgHostKey)
          : selectedApiProvider === 'igdb'
          ? await fetchIgdbGameMetadata(gameTitle.trim())
          : await fetchGameMetadataWithFallback(gameTitle.trim(), config, artworkProvider);

      if (res.ok && artworkProvider === 'thegamesdb' && selectedApiProvider !== 'thegamesdb') {
        const tgdbArt = await fetchTheGamesDbGameMetadata(
          res.name || gameTitle.trim(),
          config.thegamesdbApiKey
        );
        if (tgdbArt.ok) {
          res = {
            ...res,
            thegamesdbId: tgdbArt.thegamesdbId || res.thegamesdbId,
            coverUrl: tgdbArt.coverUrl || res.coverUrl,
            logoUrl: tgdbArt.logoUrl || res.logoUrl,
            bannerUrl: tgdbArt.bannerUrl || res.bannerUrl,
            gallery: [...(tgdbArt.gallery || []), ...(res.gallery || [])],
            sourceApi: `${res.sourceApi || selectedApiProvider.toUpperCase()} + TheGamesDB Art`,
          };
        }
      }

      setIsSearchingApi(false);
      if (res.ok) {
        const item = {
          name: res.name || gameTitle,
          year: res.year || '2024',
          cover: res.coverUrl || '',
          logo: res.logoUrl || '',
          banner: res.bannerUrl || '',
          platform: res.platform || subPlatform,
          reqs: res.minReqs || minReqs,
          developer: res.developer || 'Estudio Destacado',
          genre: res.genre || 'Acción / RPG',
        };
        setApiSearchResults([item]);
        setGameTitle(item.name);
        setGameYear(item.year);
        setDeveloper(item.developer);
        setGenre(item.genre);
        if (item.cover) setCoverUrl(item.cover);
        if (item.logo) setLogoUrl(item.logo);
        if (item.banner) setBannerUrl(item.banner);
        if (item.reqs) setMinReqs(item.reqs);

        onRecordImportedGames?.([
          {
            id: `game-${selectedApiProvider}-${item.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
            thegamesdbId: res.thegamesdbId,
            name: item.name,
            released: res.released || item.year,
            year: item.year,
            developer: item.developer,
            genre: item.genre,
            platform: item.platform,
            synopsis: res.synopsis || '',
            coverUrl:
              item.cover ||
              'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
            logoUrl:
              res.logoUrl ||
              item.cover ||
              'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&auto=format&fit=crop&q=80',
            bannerUrl:
              res.bannerUrl ||
              item.cover ||
              'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
            gallery: res.gallery,
            minReqs: res.minReqs || minReqs,
            recReqs: res.recReqs || recReqs,
            sourceApi: res.sourceApi || selectedApiProvider.toUpperCase(),
            importedAt: Date.now(),
          },
        ]);

        // Verify completeness of mandatory metadata fields
        const check = verifyGameMetadataCompleteness(res);
        if (!check.isComplete && check.warningMessage) {
          onToast(check.warningMessage, 'warning');
        } else {
          onToast(
            `Metadatos y artworks (${artworkProvider.toUpperCase()}) extraídos con éxito`,
            'success'
          );
        }
      } else {
        const fallbackRes = await fetchGameMetadataWithFallback(
          gameTitle.trim(),
          config,
          artworkProvider
        );
        if (fallbackRes.ok) {
          const item = {
            name: fallbackRes.name || gameTitle,
            year: fallbackRes.year || '2024',
            cover: fallbackRes.coverUrl || '',
            logo: fallbackRes.logoUrl || '',
            banner: fallbackRes.bannerUrl || '',
            platform: fallbackRes.platform || subPlatform,
            reqs: fallbackRes.minReqs || minReqs,
            developer: fallbackRes.developer || 'Estudio',
            genre: fallbackRes.genre || 'Género',
          };
          setApiSearchResults([item]);
          setGameTitle(item.name);
          setGameYear(item.year);
          setDeveloper(item.developer);
          setGenre(item.genre);
          if (item.cover) setCoverUrl(item.cover);
          if (item.logo) setLogoUrl(item.logo);
          if (item.banner) setBannerUrl(item.banner);

          onRecordImportedGames?.([
            {
              id: `game-fb-${item.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
              thegamesdbId: fallbackRes.thegamesdbId,
              name: item.name,
              released: fallbackRes.released || item.year,
              year: item.year,
              developer: item.developer,
              genre: item.genre,
              platform: item.platform,
              synopsis: fallbackRes.synopsis || '',
              coverUrl:
                item.cover ||
                'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
              logoUrl:
                fallbackRes.logoUrl ||
                item.cover ||
                'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&auto=format&fit=crop&q=80',
              bannerUrl:
                fallbackRes.bannerUrl ||
                item.cover ||
                'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
              gallery: fallbackRes.gallery,
              minReqs: fallbackRes.minReqs || minReqs,
              recReqs: fallbackRes.recReqs || recReqs,
              sourceApi: fallbackRes.sourceApi || 'TheGamesDB',
              importedAt: Date.now(),
            },
          ]);

          const check = verifyGameMetadataCompleteness(fallbackRes);
          if (!check.isComplete && check.warningMessage) {
            onToast(check.warningMessage, 'warning');
          } else {
            onToast(
              `Metadatos recuperados con artworks de ${artworkProvider.toUpperCase()}`,
              'success'
            );
          }
        } else {
          onToast(res.error || 'No se encontraron resultados.', 'warning');
        }
      }
    } catch (err) {
      setIsSearchingApi(false);
      onToast(err instanceof Error ? err.message : 'Error en búsqueda API', 'error');
    }
  };

  const handleSelectApiItem = (item: typeof apiSearchResults[0]) => {
    setGameTitle(item.name);
    setGameYear(item.year);
    if (item.cover) setCoverUrl(item.cover);
    if (item.logo) setLogoUrl(item.logo);
    if (item.banner) setBannerUrl(item.banner);
    if (item.developer) setDeveloper(item.developer);
    if (item.genre) setGenre(item.genre);
    if (item.reqs) setMinReqs(item.reqs);
    onToast('Metadatos seleccionados aplicados', 'success');
  };

  const handleGenerateAndInsert = () => {
    if (!gameTitle.trim()) {
      onToast('Por favor introduce el nombre del videojuego.', 'error');
      return;
    }

    const resolvedCover =
      coverUrl.trim() ||
      'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80';
    const resolvedLogo = logoUrl.trim() || resolvedCover;
    const resolvedBanner =
      bannerUrl.trim() ||
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80';
    const resolvedHack = requiresHack
      ? `SÍ (${hackDetails})`
      : 'NO (Versión Original / Libre)';
    const resolvedDev = developer.trim() || 'Estudio Independiente';
    const resolvedYear = gameYear.trim() || '2024';

    const variablesMap: Record<string, string> = {
      nombre_juego: gameTitle.trim(),
      juego_nombre: gameTitle.trim(),
      titulo: gameTitle.trim(),
      fecha_lanzamiento: resolvedYear,
      anio: resolvedYear,
      desarrollador: resolvedDev,
      genero: genre,
      generos: genre,
      plataforma: subPlatform,
      juego_plataforma: subPlatform,
      requisitos_minimos: minReqs,
      juego_req_min: minReqs,
      req_minimos: minReqs,
      requisitos_recomendados: recReqs,
      juego_req_rec: recReqs,
      req_recomendados: recReqs,
      chipeo_hack: resolvedHack,
      juego_hack: resolvedHack,
      chipy_hack: requiresHack ? `HACK / CHIPEO: ${hackDetails}` : 'Sin modificaciones necesarias',
      logo_juego: resolvedLogo,
      logo_url: resolvedLogo,
      portada_juego: resolvedCover,
      caratula_url: resolvedCover,
      poster_url: resolvedCover,
      portada: resolvedCover,
      banner_juego: resolvedBanner,
      banner_url: resolvedBanner,
      sinopsis: `Videojuego aportado por la comunidad con soporte completo para ${subPlatform}.`,
      media_type: 'game',
    };

    const snippet = `[center][b][color=#244061][size=24]${gameTitle.trim()} (${resolvedYear}) [${subPlatform}][/size][/color][/b][/center]

[center][img size=350]${resolvedCover}[/img][/center]

[center][img]${resolvedCover}[/img][/center]

[center][size=22][i][b][color=#3366ff]Ficha del Juego[/color][/b][/i][/size]

[b]Desarrollador:[/b] ${resolvedDev}
[b]Género:[/b] ${genre}
[b]Plataforma:[/b] ${subPlatform}
[b]Fecha de Lanzamiento:[/b] ${resolvedYear}
[b]Chipeo / Hack / Modificación:[/b] ${resolvedHack}
[/center]

[center][size=22][i][b][color=#3366ff]Requisitos del Sistema[/color][/b][/i][/size]

[b]Requisitos Mínimos:[/b]
[quote]${minReqs}[/quote]

[b]Requisitos Recomendados:[/b]
[quote]${recReqs}[/quote]
[/center]

[center][img]${resolvedBanner}[/img][/center]

[center][size=20][b][color=#33cc33]¡Disfruta del título aportado por la comunidad![/color][/b][/size][/center]`;

    onInsertGameBbCode(snippet, variablesMap);
    onToast('Plantilla de Videojuego aplicada con todas las etiquetas cerradas', 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#12141c] border border-blue-500/30 rounded-2xl shadow-2xl overflow-hidden text-gray-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#181b26] border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-blue-600/20 text-blue-400 rounded-xl text-xl">🏆</span>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">TheGamesDB & Metadatos de Videojuegos</h2>
              <p className="text-xs text-gray-400">Proveedor Principal de Imágenes y Verificación de Completitud</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenGameDashboard && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGameDashboard();
                }}
                className="px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/40 text-cyan-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                🕹️ Abrir GameDashboard
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-all"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* API Metadata Search Bar */}
          <div className="p-4 bg-blue-950/20 border border-blue-500/20 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                API de Metadatos (+ Proveedor de Artworks)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(['thegamesdb', 'igdb', 'rawg', 'mobygames', 'steamgriddb'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setSelectedApiProvider(prov)}
                    className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer ${
                      selectedApiProvider === prov
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    {prov.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/30 border border-amber-500/25">
              <div className="text-[11px] text-amber-300 font-semibold">
                🎨 Proveedor de Artworks (Boxart / ClearLogo / Banner):
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['thegamesdb', '🏆 TheGamesDB'],
                    ['rawg', '🎮 RAWG'],
                    ['igdb', '🟣 IGDB'],
                  ] as const
                ).map(([artKey, artLabel]) => (
                  <button
                    key={artKey}
                    type="button"
                    onClick={() => setArtworkProvider(artKey)}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border font-bold transition-all cursor-pointer ${
                      artworkProvider === artKey
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {artLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={gameTitle}
                onChange={(e) => setGameTitle(e.target.value)}
                placeholder="Ej. Resident Evil 4, God of War, Zelda..."
                className="flex-1 px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleLiveApiSearch}
                disabled={isSearchingApi}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer disabled:opacity-50"
              >
                {isSearchingApi ? 'Buscando...' : `🔍 Buscar (${selectedApiProvider.toUpperCase()})`}
              </button>
            </div>

            {/* API Search Results List */}
            {apiSearchResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                {apiSearchResults.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectApiItem(item)}
                    className="p-2.5 bg-black/60 border border-gray-800 hover:border-blue-500/60 rounded-xl cursor-pointer transition-all flex gap-3 items-center group"
                  >
                    {item.cover && <img src={item.cover} alt={item.name} className="w-14 h-18 object-cover rounded-lg group-hover:scale-105 transition-transform" />}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-blue-400 truncate">{item.developer || item.platform}</div>
                      <div className="text-[10px] text-gray-400">Año: {item.year}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Nombre del Videojuego</label>
              <input
                type="text"
                value={gameTitle}
                onChange={(e) => setGameTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                placeholder="Nombre oficial del juego"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Año de Lanzamiento</label>
              <input
                type="text"
                value={gameYear}
                onChange={(e) => setGameYear(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                placeholder="2024"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Desarrollador / Estudio</label>
              <input
                type="text"
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                placeholder="Ej. Capcom, Nintendo..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Género</label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                placeholder="Survival Horror, RPG..."
              />
            </div>

          </div>

          {/* Platform Category Selector */}
          <div className="space-y-3 pt-2 border-t border-gray-800">
            <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider">Plataforma de Destino / Ejecución</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { id: 'pc', label: '💻 PC (Windows/Linux)', desc: 'Requisitos hardware' },
                { id: 'playstation', label: '🎮 PlayStation', desc: 'PS1, PS2, PS3, PS4, PS5 (Chipeo)' },
                { id: 'xbox', label: '🟢 Xbox / Series', desc: 'Xbox, 360, One, Series X/S' },
                { id: 'emulator', label: '⚙️ Emuladores', desc: 'Yuzu, Dolphin, PCSX2, etc.' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setPlatformCategory(cat.id as GamePlatformCategory);
                    if (cat.id === 'pc') setSubPlatform('Windows 10 / 11 64-bit (PC)');
                    else if (cat.id === 'playstation') setSubPlatform('PlayStation 2 (Chipeado / Modchip)');
                    else if (cat.id === 'xbox') setSubPlatform('Xbox 360 (RGH / JTAG)');
                    else setSubPlatform('Nintendo Switch (Yuzu / Ryujinx)');
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    platformCategory === cat.id
                      ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg'
                      : 'bg-black/30 border-gray-800 text-gray-400 hover:bg-black/50'
                  }`}
                >
                  <div className="text-xs font-bold text-white mb-0.5">{cat.label}</div>
                  <div className="text-[10px] text-gray-400">{cat.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Sub-platform specific & HACK options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Variante / Dispositivo Específico</label>
              <select
                value={subPlatform}
                onChange={(e) => setSubPlatform(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
              >
                {platformCategory === 'pc' && (
                  <>
                    <option value="Windows 10 / 11 64-bit (PC)">Windows 10 / 11 64-bit (PC)</option>
                    <option value="Steam Deck / Linux Proton">Steam Deck / Linux Proton</option>
                  </>
                )}
                {platformCategory === 'playstation' && (
                  <>
                    <option value="PlayStation 2 (Chipeado / Modchip)">PlayStation 2 (Chipeado / Modchip)</option>
                    <option value="PlayStation 3 (HEN / CFW Custom Firmware)">PlayStation 3 (HEN / CFW Custom Firmware)</option>
                    <option value="PlayStation 4 (Jailbreak GoldHEN 9.00/11.00)">PlayStation 4 (Jailbreak GoldHEN 9.00/11.00)</option>
                    <option value="PlayStation 1 (Modchip / Copias de seguridad)">PlayStation 1 (Modchip / Copias de seguridad)</option>
                  </>
                )}
                {platformCategory === 'xbox' && (
                  <>
                    <option value="Xbox 360 (RGH / JTAG Modificado)">Xbox 360 (RGH / JTAG Modificado)</option>
                    <option value="Xbox One (Original / Store)">Xbox One (Original / Store)</option>
                    <option value="Xbox Series X/S (Developer Mode)">Xbox Series X/S (Developer Mode)</option>
                  </>
                )}
                {platformCategory === 'emulator' && (
                  <>
                    <option value="Nintendo Switch (Yuzu / Ryujinx Emulator)">Nintendo Switch (Yuzu / Ryujinx)</option>
                    <option value="Nintendo GameCube / Wii (Dolphin Emulator)">Nintendo GameCube / Wii (Dolphin)</option>
                    <option value="Sony PS2 (PCSX2 Emulator)">Sony PS2 (PCSX2)</option>
                    <option value="Sony PS3 (RPCS3 Emulator)">Sony PS3 (RPCS3)</option>
                    <option value="Sony PSP (PPSSPP Emulator)">Sony PSP (PPSSPP)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-300">¿Requiere HACK o Chipeo?</label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requiresHack}
                    onChange={(e) => setRequiresHack(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
              <input
                type="text"
                value={hackDetails}
                onChange={(e) => setHackDetails(e.target.value)}
                disabled={!requiresHack}
                className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500 disabled:opacity-50"
                placeholder="Ej. Modchip Matrix / RGH / GoldHEN..."
              />
            </div>
          </div>

          {/* PC / Emulator System Requirements */}
          {(platformCategory === 'pc' || platformCategory === 'emulator') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-800">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Requisitos Mínimos</label>
                <textarea
                  value={minReqs}
                  onChange={(e) => setMinReqs(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                  placeholder="OS, CPU, RAM, GPU, Almacenamiento..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Requisitos Recomendados</label>
                <textarea
                  value={recReqs}
                  onChange={(e) => setRecReqs(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                  placeholder="OS, CPU, RAM, GPU, Almacenamiento..."
                />
              </div>
            </div>
          )}

          {/* Cover URL */}
          <div className="pt-2 border-t border-gray-800">
            <label className="block text-xs font-medium text-gray-300 mb-1">URL de la Carátula / Poster Art (TheGamesDB Primary)</label>
            <input
              type="text"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-black/40 border border-gray-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
              placeholder="https://... (obtenido automáticamente de TheGamesDB)"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[#181b26] border-t border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 font-medium text-sm rounded-xl transition-all"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleGenerateAndInsert}
            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2"
          >
            🚀 Insertar Plantilla de Videojuego
          </button>
        </div>

      </div>
    </div>
  );
};
