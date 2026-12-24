import React, { useState } from 'react';
import { BookOpen, Search, Download, Bookmark, FileText, CheckCircle2, Star, Eye } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface DigitalLibraryViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const DigitalLibraryView: React.FC<DigitalLibraryViewProps> = ({ activeUser, activeSchool }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [previewBook, setPreviewBook] = useState<any | null>(null);

  const libraryItems = [
    {
      id: 'lib-1',
      title: 'Python for Young Innovators: Building Real-World Apps',
      author: 'Dr. Chloe van Wyk',
      category: 'Computer Science',
      pages: 142,
      format: 'PDF / E-Pub',
      rating: 4.9,
      downloads: 420,
      description: 'Comprehensive curriculum guide covering loops, lists, dictionaries, API calls, and GUI development using Python.',
    },
    {
      id: 'lib-2',
      title: 'Grade 8 & 9 Natural Science Study Notes & Past Papers',
      author: 'Department of Basic Education',
      category: 'Science',
      pages: 88,
      format: 'PDF',
      rating: 4.8,
      downloads: 780,
      description: 'Term 1 to Term 4 consolidated review with verified answer memorandums, diagrams, and revision quizzes.',
    },
    {
      id: 'lib-3',
      title: 'Robotics & Microcontroller Circuits with Arduino',
      author: 'STEAM Curriculum Lab',
      category: 'Robotics',
      pages: 110,
      format: 'PDF / Interactive',
      rating: 4.9,
      downloads: 350,
      description: 'Step-by-step schematics for breadboard wiring, ultrasonic sensor distance measuring, and motor shields.',
    },
    {
      id: 'lib-4',
      title: 'CBSE Mathematics Exemplar: High School Algebra & Geometry',
      author: 'National Board Council',
      category: 'Mathematics',
      pages: 215,
      format: 'PDF',
      rating: 4.7,
      downloads: 610,
      description: 'Exemplar problem sets covering quadratic equations, trigonometry, Euclidean geometry proofs, and statistics.',
    },
  ];

  const filteredItems = libraryItems.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.author.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Digital E-Library &amp; Study Resource Hub
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Curated curriculum e-books, study guides, and past examination papers with built-in PDF reading for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 shadow-xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search e-books, past papers, authors…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-2">
          {['All', 'Computer Science', 'Science', 'Robotics', 'Mathematics'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#3B5BDB] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-5">
        {filteredItems.map((book) => (
          <div key={book.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-[#3B5BDB] dark:text-[#7493FF]">
                  {book.category}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-500">
                  <Star className="w-3.5 h-3.5 fill-amber-500" aria-hidden="true" />
                  {book.rating}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{book.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">By {book.author}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {book.description}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="text-[11px] text-slate-400 font-mono">
                {book.pages} pages · {book.format}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewBook(book)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Read Online
                </button>
                <button
                  type="button"
                  onClick={() => alert(`Starting encrypted offline download for "${book.title}"…`)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {previewBook && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-mono text-[#3B5BDB] dark:text-[#7493FF]">{previewBook.category}</span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{previewBook.title}</h3>
                <p className="text-xs text-slate-500">By {previewBook.author} · {previewBook.pages} Pages</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6 space-y-3 font-mono text-xs text-slate-700 dark:text-slate-300 max-h-80 overflow-y-auto">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">Chapter 1: Foundations &amp; First Principles</div>
              <p className="leading-relaxed">
                Welcome to this comprehensive study guide designed for the SteamHub learning network. In this introductory chapter, students explore fundamental computational models, foundational equations, and guided laboratory experiments.
              </p>
              <div className="p-3 rounded border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 text-[11px]">
                💡 Key Formula / Rule: Always encapsulate module functions with single-responsibility scope to maximize maintainability and testability.
              </div>
              <p className="leading-relaxed">
                Review the end-of-chapter assessment questions and submit solutions through your course portal for automated teacher grading.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">Digital Watermark: {activeUser?.email || 'Verified Student'}</span>
              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                className="rounded-lg bg-[#3B5BDB] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Close Reader
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
