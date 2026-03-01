import React, { useState, useMemo, useRef, useEffect } from 'react';
import Graph3D from './components/Graph3D';
import { INITIAL_DATA, LAST_UPDATED } from './constants';
import { GraphData, GraphNode } from './types';
import { summarizeTweets } from './services/geminiService';
import { X as XIcon, ExternalLink, Building2, Link2, ChevronLeft, ChevronRight, Menu, Calendar, BadgeCheck, MapPin, Search, HelpCircle } from 'lucide-react';

// TODO: replace with your own details
const CREATOR_PROFILE: GraphNode = {
  id: 'your_handle',
  name: 'Your Name',
  handle: 'your_handle',
  group: 'biotech',
  role: 'Creator of this page',
  bio: 'Your bio here.',
  joinedDate: 'Jan 2024',
  verified: 'blue',
};

const CATEGORIES = [
  { key: 'pharma',          color: '#FFD4A3', label: 'Pharma' },
  { key: 'biotech',         color: '#A3FFD4', label: 'Biotech' },
  { key: 'researcher',      color: '#E0B3FF', label: 'Researcher / Academia' },
  { key: 'active_follower', color: '#FFF3A3', label: 'Active Follower' },
];

export default function App() {
  const [data] = useState<GraphData>(INITIAL_DATA);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 768);
  const [isLegendOpen, setIsLegendOpen] = useState(true);
  const [showMethodology, setShowMethodology] = useState(false);

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [showCreatorCard, setShowCreatorCard] = useState(false);

  const [tweetSummaries, setTweetSummaries] = useState<Map<string, string>>(new Map());
  const [summaryLoading, setSummaryLoading] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile && isSidebarOpen && window.innerWidth < 768) setIsSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!selectedNode) return;
    const tweets = selectedNode.recentTweets;
    if (!tweets || tweets.length === 0) return;
    if (tweetSummaries.has(selectedNode.id)) return;
    if (summaryLoading.has(selectedNode.id)) return;

    const nodeId = selectedNode.id;
    const name   = selectedNode.name;

    setSummaryLoading(prev => { const next = new Set(prev); next.add(nodeId); return next; });

    summarizeTweets(tweets, name)
      .then(summary => {
        setTweetSummaries(prev => new Map(prev).set(nodeId, summary));
      })
      .catch(() => {
        setTweetSummaries(prev => new Map(prev).set(nodeId, ''));
      })
      .finally(() => {
        setSummaryLoading(prev => { const next = new Set(prev); next.delete(nodeId); return next; });
      });
  }, [selectedNode?.id]);

  const sortedNodes = useMemo(() => {
    const counts = new Map<string, number>();
    data.links.forEach(link => {
      const s = typeof link.source === 'object' ? (link.source as any).id : link.source;
      const t = typeof link.target === 'object' ? (link.target as any).id : link.target;
      counts.set(s, (counts.get(s) || 0) + 1);
      counts.set(t, (counts.get(t) || 0) + 1);
    });
    return [...data.nodes].map(node => ({ ...node, val: counts.get(node.id) || 0 }))
      .sort((a, b) => (b.followers || b.val || 0) - (a.followers || a.val || 0));
  }, [data]);

  const nodeRankMap = useMemo(() => {
    const map = new Map<string, number>();
    sortedNodes.forEach((node, idx) => map.set(node.id, idx + 1));
    return map;
  }, [sortedNodes]);

  const filteredNodes = useMemo(() => {
    let nodes = sortedNodes;
    if (selectedCategory) nodes = nodes.filter(node => node.group === selectedCategory);
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      nodes = nodes.filter(node =>
        (node.name || '').toLowerCase().includes(query) ||
        (node.handle || '').toLowerCase().includes(query) ||
        (node.role || '').toLowerCase().includes(query) ||
        (node.associated || '').toLowerCase().includes(query) ||
        (node.bio || '').toLowerCase().includes(query) ||
        ((node as any).bioTags || []).join(' ').toLowerCase().includes(query)
      );
    }
    return nodes;
  }, [sortedNodes, searchQuery, selectedCategory]);

  const filteredGraphData = useMemo(() => {
    if (!selectedCategory) return data;
    const filteredNodeIds = new Set(data.nodes.filter(n => n.group === selectedCategory).map(n => n.id));
    return {
      nodes: data.nodes.filter(n => filteredNodeIds.has(n.id)),
      links: data.links.filter(link => {
        const sId = typeof link.source === 'object' ? (link.source as any).id : link.source;
        const tId = typeof link.target === 'object' ? (link.target as any).id : link.target;
        return filteredNodeIds.has(sId) && filteredNodeIds.has(tId);
      }),
    };
  }, [data, selectedCategory]);

  useEffect(() => {
    if (selectedNode && itemRefs.current.has(selectedNode.id)) {
      itemRefs.current.get(selectedNode.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedNode]);

  const nodeCount = data?.nodes?.length || 0;
  const linkCount = data?.links?.length || 0;

  const handleNodeClick = (node: GraphNode) => {
    setShowCreatorCard(false);
    if (selectedNode?.id === node.id) { setSelectedNode(null); return; }
    setSelectedNode(node);
    if (isMobile) setIsSidebarOpen(false);
  };

  const closeSelection = () => { setSelectedNode(null); setShowCreatorCard(false); };

  const handleCategoryClick = (category: string) => {
    setSelectedCategory(prev => prev === category ? null : category);
    setSelectedNode(null);
    setShowCreatorCard(false);
  };

  const getProfileImage = (node: GraphNode) => {
    if (node.imageUrl) return node.imageUrl;
    if (node.handle) return `https://unavatar.io/twitter/${node.handle}`;
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(node.name)}&background=random&color=fff&size=128`;
  };

  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    e.currentTarget.onerror = null;
    if (selectedNode) {
      e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedNode.name)}&background=1e293b&color=cbd5e1&size=128`;
    }
  };

  const formatNumber = (num: number | undefined): string => {
    if (!num) return '0';
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  return (
    <div className="w-full h-screen relative overflow-hidden bg-[#0B0C15] text-white font-sans">

      <Graph3D
        data={filteredGraphData}
        onNodeClick={handleNodeClick}
        onClearSelection={closeSelection}
        selectedNode={selectedNode}
        keepOrphans={!!selectedCategory}
      />

      {/* LEFT SIDEBAR */}
      <div className={`absolute top-0 left-0 h-full bg-[#05060A]/80 backdrop-blur-xl border-r border-white/10 z-30 transition-all duration-300 ease-in-out flex flex-col ${isMobile ? (isSidebarOpen ? 'w-72 translate-x-0' : 'w-72 -translate-x-72') : (isSidebarOpen ? 'w-80 translate-x-0' : 'w-80 -translate-x-80')}`}>
        <div className="px-4 py-3 border-b border-white/10 bg-[#05060A]/50">
          <h1 className="text-xl font-display font-bold text-white tracking-tight">AI4BIO on X</h1>
          <p className="text-xs text-slate-400 mt-0.5">Data last updated: {LAST_UPDATED}</p>
        </div>

        <div className="p-3 border-b border-white/10">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, handle, or role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-800/50 border border-white/10 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/50"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                <XIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div ref={listContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden p-2 custom-scrollbar">
          {filteredNodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            return (
              <button
                key={node.id}
                ref={(el) => { if (el) itemRefs.current.set(node.id, el); else itemRefs.current.delete(node.id); }}
                onClick={() => handleNodeClick(node)}
                className={`w-full text-left p-3 rounded-xl mb-1 flex items-center gap-3 transition-all duration-200 border ${isSelected ? 'bg-teal-600/20 border-teal-500/50 shadow-lg shadow-teal-900/20' : 'hover:bg-white/5 border-transparent'}`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${isSelected ? 'bg-teal-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                  {nodeRankMap.get(node.id)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5 truncate">
                    <span className={`text-sm font-semibold ${isSelected ? 'text-white' : 'text-slate-200'}`}>{node.name}</span>
                    {node.handle && <span className="text-xs text-slate-500 font-mono truncate">@{node.handle}</span>}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-xs text-slate-500 truncate flex-1">
                      {node.role ? `${node.role}${node.associated && node.associated !== node.name ? ` @ ${node.associated}` : ''}` : '\u00A0'}
                    </span>
                    <span className="text-[10px] text-slate-600 whitespace-nowrap shrink-0">
                      {node.followers
                        ? node.followers >= 1000000 ? `${(node.followers / 1000000).toFixed(1)}M` : `${Math.round(node.followers / 1000)}K`
                        : `${node.val} conn.`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Creator Profile */}
        <div className="border-t border-white/10 bg-[#05060A]/50 p-2">
          <button
            onClick={() => { setSelectedNode(null); setShowCreatorCard(true); }}
            className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all duration-200 border ${showCreatorCard ? 'bg-teal-600/20 border-teal-500/50' : 'hover:bg-white/5 border-transparent'}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${showCreatorCard ? 'bg-teal-500 text-white' : 'bg-slate-800 text-slate-400'}`}>x</div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5 truncate">
                <span className={`text-sm font-semibold ${showCreatorCard ? 'text-white' : 'text-slate-200'}`}>Jenny</span>
                <span className="text-xs text-slate-500 font-mono truncate">@Jenny_the_Bunny</span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-slate-500 truncate">Creator of this page</span>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Sidebar Toggle */}
      <button
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className={`absolute top-6 z-40 p-2 bg-slate-800/80 text-white border border-white/10 rounded-r-lg hover:bg-slate-700 transition-all duration-300 ${isMobile ? (isSidebarOpen ? 'left-72' : 'left-0') : (isSidebarOpen ? 'left-80' : 'left-0')}`}
      >
        {isSidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {/* FLOATING DETAILS CARD */}
      {(selectedNode || showCreatorCard) && (
        <div className={`fixed z-50 animate-in fade-in duration-300 pointer-events-none flex flex-col gap-4 ${isMobile ? 'bottom-20 left-4 right-4 w-auto' : 'top-6 right-6 w-[400px] max-w-[calc(100vw-48px)] slide-in-from-right-10'}`}>

          {showCreatorCard && (
            <div className="bg-[#090A10]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl pointer-events-auto relative overflow-hidden">
              <div className="h-24 bg-gradient-to-br from-teal-900/50 via-slate-800/50 to-emerald-900/30 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-[#090A10]/80 to-transparent" />
              </div>
              <button onClick={closeSelection} className="absolute top-3 right-3 p-1.5 bg-black/40 hover:bg-black/60 rounded-full text-white/80 hover:text-white transition-colors z-20 backdrop-blur-sm">
                <XIcon className="w-4 h-4" />
              </button>
              <div className="px-4 pb-4 relative">
                <div className="flex justify-between items-start">
                  <div className="relative -mt-12 mb-3">
                    <img src={getProfileImage(CREATOR_PROFILE)} alt={CREATOR_PROFILE.name}
                      onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(CREATOR_PROFILE.name)}&background=1e293b&color=cbd5e1&size=128`; }}
                      className="w-20 h-20 rounded-full border-4 border-[#090A10] object-cover bg-slate-800 shadow-lg" />
                  </div>
                  <a href={`https://x.com/${CREATOR_PROFILE.handle}`} target="_blank" rel="noopener noreferrer"
                    className="mt-3 px-5 py-2 bg-white hover:bg-white/90 text-black font-bold text-sm rounded-full transition-all">Follow</a>
                </div>
                <div className="mb-3">
                  <h2 className="text-xl font-bold text-white flex items-center gap-1.5">
                    {CREATOR_PROFILE.name}
                    <BadgeCheck className="w-5 h-5 text-blue-400 fill-blue-400/20" />
                  </h2>
                  <div className="text-slate-500 text-sm">@{CREATOR_PROFILE.handle}</div>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed mb-3">{CREATOR_PROFILE.bio}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                  <div className="flex items-center gap-1"><Calendar className="w-4 h-4" /><span>Joined {CREATOR_PROFILE.joinedDate}</span></div>
                </div>
              </div>
            </div>
          )}

          {selectedNode && (
            <div className="bg-[#090A10]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl pointer-events-auto relative overflow-hidden max-h-[80vh] flex flex-col">
              <div className="h-24 bg-gradient-to-br from-teal-900/50 via-slate-800/50 to-emerald-900/30 relative flex-shrink-0">
                <div className="absolute inset-0 bg-gradient-to-t from-[#090A10]/80 to-transparent" />
              </div>
              <button onClick={closeSelection} className="absolute top-3 right-3 p-1.5 bg-black/40 hover:bg-black/60 rounded-full text-white/80 hover:text-white transition-colors z-20 backdrop-blur-sm">
                <XIcon className="w-4 h-4" />
              </button>
              <div className="px-4 pb-4 relative overflow-y-auto custom-scrollbar">
                <div className="flex justify-between items-start">
                  <div className="relative -mt-12 mb-3">
                    <img src={getProfileImage(selectedNode)} alt={selectedNode.name} onError={handleImageError}
                      className="w-20 h-20 rounded-full border-4 border-[#090A10] object-cover bg-slate-800 shadow-lg" />
                  </div>
                  {selectedNode.handle && (
                    <a href={`https://x.com/${selectedNode.handle}`} target="_blank" rel="noopener noreferrer"
                      className="mt-3 px-5 py-2 bg-white hover:bg-white/90 text-black font-bold text-sm rounded-full transition-all">Follow</a>
                  )}
                </div>
                <div className="mb-3">
                  <h2 className="text-xl font-bold text-white flex items-center gap-1.5">
                    {selectedNode.name}
                    {selectedNode.verified === 'gold' && <BadgeCheck className="w-5 h-5 text-amber-400 fill-amber-400/20" />}
                    {selectedNode.verified === 'blue' && <BadgeCheck className="w-5 h-5 text-blue-400 fill-blue-400/20" />}
                  </h2>
                  <div className="text-slate-500 text-sm">@{selectedNode.handle}</div>
                </div>
                {(selectedNode.bio || selectedNode.role) && (
                  <p className="text-sm text-slate-200 leading-relaxed mb-3">
                    {selectedNode.bio || `${selectedNode.role}${selectedNode.associated ? ` @ ${selectedNode.associated}` : ''}`}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 mb-4">
                  {selectedNode.location && <div className="flex items-center gap-1"><MapPin className="w-4 h-4" /><span>{selectedNode.location}</span></div>}
                  {selectedNode.website && (
                    <a href={`https://${selectedNode.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-teal-400 hover:underline">
                      <Link2 className="w-4 h-4" /><span>{selectedNode.website}</span>
                    </a>
                  )}
                  {selectedNode.joinedDate && <div className="flex items-center gap-1"><Calendar className="w-4 h-4" /><span>Joined {selectedNode.joinedDate}</span></div>}
                </div>
                {(selectedNode.followers || selectedNode.following) && (
                  <div className="flex gap-4 text-sm">
                    {selectedNode.following !== undefined && (
                      <div><span className="font-bold text-white">{formatNumber(selectedNode.following)}</span><span className="text-slate-500 ml-1">Following</span></div>
                    )}
                    {selectedNode.followers !== undefined && (
                      <div><span className="font-bold text-white">{formatNumber(selectedNode.followers)}</span><span className="text-slate-500 ml-1">Followers</span></div>
                    )}
                  </div>
                )}

                {/* Tweet summary + recent posts */}
                {selectedNode.recentTweets && selectedNode.recentTweets.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/10">
                    {/* AI Summary */}
                    <div className="mb-4">
                      <h3 className="text-[10px] font-semibold text-teal-400 uppercase tracking-wider mb-2">AI Summary</h3>
                      {summaryLoading.has(selectedNode.id) ? (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <div className="w-3 h-3 border border-teal-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                          Generating summary…
                        </div>
                      ) : tweetSummaries.get(selectedNode.id) ? (
                        <p className="text-xs text-slate-300 leading-relaxed">{tweetSummaries.get(selectedNode.id)}</p>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Add VITE_GEMINI_API_KEY to .env to enable summaries.</p>
                      )}
                    </div>

                    {/* Raw tweets */}
                    <h3 className="text-[10px] font-semibold text-teal-400 uppercase tracking-wider mb-2">Recent Posts</h3>
                    <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                      {selectedNode.recentTweets.map((tweet, i) => {
                        const dateStr = tweet.date
                          ? new Date(tweet.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                          : '';
                        const displayText = tweet.isRetweet && tweet.text.startsWith('RT @')
                          ? tweet.text.slice(tweet.text.indexOf(':') + 2).trim()
                          : tweet.text;
                        return (
                          <div key={i} className="text-xs text-slate-300 bg-white/5 rounded-lg p-2.5 leading-relaxed">
                            {tweet.isRetweet && (
                              <span className="text-slate-500 text-[10px] mr-1.5">↩ RT</span>
                            )}
                            {displayText}
                            {dateStr && <div className="text-[10px] text-slate-500 mt-1">{dateStr}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className={`absolute z-20 bg-[#0B0C15]/80 backdrop-blur-md border border-white/10 rounded-xl transition-all duration-300 ease-in-out ${isMobile ? 'top-4 right-4' : 'bottom-6 right-6'} ${isLegendOpen ? 'p-4' : 'p-2'}`}>
        <button onClick={() => setIsLegendOpen(!isLegendOpen)} className="flex items-center gap-2 w-full text-left">
          <div className="text-xs text-slate-400 uppercase tracking-wider font-medium">Legend</div>
          <ChevronRight className={`w-3 h-3 text-slate-400 transition-transform duration-300 ${isLegendOpen ? 'rotate-90' : ''}`} />
        </button>
        <div className={`flex flex-col gap-1 overflow-hidden transition-all duration-300 ease-in-out ${isLegendOpen ? 'mt-3 max-h-60 opacity-100' : 'max-h-0 opacity-0'}`}>
          {CATEGORIES.map(cat => (
            <button
              key={cat.key}
              onClick={() => handleCategoryClick(cat.key)}
              className={`flex items-center gap-2 px-2 py-1 rounded-md transition-all duration-200 text-left ${selectedCategory === cat.key ? 'bg-white/10 ring-1 ring-white/20' : 'hover:bg-white/5'} ${selectedCategory && selectedCategory !== cat.key ? 'opacity-40' : 'opacity-100'}`}
            >
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color, boxShadow: `0 0 8px ${cat.color}` }} />
              <span className="text-xs text-slate-300">{cat.label}</span>
            </button>
          ))}
          {selectedCategory && (
            <button onClick={() => { setSelectedCategory(null); setSelectedNode(null); }} className="text-[10px] text-teal-400 hover:text-teal-300 transition-colors mt-1 px-2">
              Clear filter
            </button>
          )}
          <div className="border-t border-white/10 my-2" />
          <button onClick={() => setShowMethodology(true)} className="flex items-center gap-1.5 text-xs text-teal-400 hover:text-teal-300 transition-colors">
            <HelpCircle className="w-3.5 h-3.5" /><span>Methodology</span>
          </button>
        </div>
      </div>

      {/* Methodology Modal */}
      {showMethodology && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowMethodology(false)} />
          <div className="relative bg-[#0B0C15] border border-white/10 rounded-2xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto custom-scrollbar">
            <div className="sticky top-0 bg-[#0B0C15] border-b border-white/10 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Methodology</h2>
              <button onClick={() => setShowMethodology(false)} className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-3 space-y-2.5">
              <div>
                <h3 className="text-xs font-semibold text-teal-400 uppercase tracking-wider mb-1">Discovery & Selection</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Starting from <span className="text-white font-medium">seed accounts</span> (pharma companies, biotech labs, AI+bio researchers, regulators), we crawl who they follow to surface the AI4BIO community. Accounts followed by multiple trusted sources rank higher. Top 100 are selected using:
                </p>
                <div className="bg-slate-800/50 border border-white/10 rounded-md px-2.5 py-1.5 font-mono text-xs text-white mt-1.5 mb-1">
                  Score = log<sub>10</sub>(followers) × seed_connections
                </div>
                <p className="text-xs text-slate-400">
                  Log scale prevents mega-accounts from dominating. Minimum 1K followers, AI4BIO keywords required in bio, blocklist for unrelated media.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-teal-400 uppercase tracking-wider mb-1">Categories</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Accounts are auto-categorised into: <span className="text-white font-medium">Pharma</span> (large drug companies), <span className="text-white font-medium">Biotech</span> (startups & builders), <span className="text-white font-medium">Researcher</span> (academia & labs), and <span className="text-white font-medium">Active Follower</span> — bio-relevant accounts that actively follow 2+ seed accounts, surfacing engaged community members who aren't yet major influencers.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-teal-400 uppercase tracking-wider mb-1">Graph & Connections</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="text-white font-medium">Click a node</span> to see who they follow within the network. Node size reflects follower count. Filter by category using the legend.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="text-xs text-slate-400">
                  Have ideas or corrections?{' '}
                  <a href="https://x.com/Jenny_the_Bunny" target="_blank" rel="noopener noreferrer" className="text-teal-400 hover:text-teal-300">Hit me up on X</a>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
      `}</style>
    </div>
  );
}
