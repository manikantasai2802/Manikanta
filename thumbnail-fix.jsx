import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search, Add, FilterList, MoreVert, Delete, Visibility,
  TrendingUp, Person, PersonOutline, AccessTime, Star, Close,
  HourglassEmpty, CheckCircle, ChevronLeft, ChevronRight,
  AttachFile, Upload, VideoLibrary, AutoAwesome, Description,
  CloudUpload, PlayCircle, InsertDriveFile, YouTube, LinkOutlined,
  Settings, Edit, SportsEsports, Public, Lock, VisibilityOff, School,
  InfoOutlined, ExpandMore, ExpandLess, Cancel, Autorenew, ErrorOutline,
} from "@mui/icons-material";
import {
  TextField, InputAdornment, Button, IconButton, Menu, MenuItem,
  Chip, LinearProgress, Dialog, DialogContent, FormControl,
  Select, CircularProgress, Tooltip, Autocomplete,
} from "@mui/material";
import PageHeader from "../../../../components/PageHeader";
import { InstructorSkeleton } from "../../../../components/SkeletonLoaders";
import { instructorCoursesAPI, categoriesAPI, gameQuestionsAPI, instructorAICourseAPI, instructorGroupsAPI } from "../../../../services/api";
import AICourseStepper from "../../../../components/AICourseStepper";
import GameQuestionsManager from "../../../../components/GameQuestionsManager";

const LS_KEY = "lms_instructor_courses";
const loadLocalCourses = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch { return []; } };
const saveLocalCourses = (c) => localStorage.setItem(LS_KEY, JSON.stringify(c));

// ─── Resolve relative /uploads/ URLs to absolute backend URLs ────────────────
const BACKEND_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const resolveUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("/uploads/")) return `${BACKEND_BASE}${url}`;
  return url;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
const FormField = ({ label, required, error, hint, children }) => (
  <div>
    <label className="block text-sm font-semibold text-[#111318] mb-1.5">
      {label} {required && <span className="text-red-500">*</span>}
      {hint && <span className="ml-1.5 text-xs font-normal text-[#9ca3af]">{hint}</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-500 mt-1">⚠ {error}</p>}
  </div>
);

const StepBar = ({ current, total, color = "blue" }) => (
  <div className="flex items-center gap-2">
    {Array.from({ length: total }, (_, i) => i + 1).map(n => (
      <div key={n} className={`h-1.5 rounded-full transition-all duration-300
        ${n === current
          ? `w-8 ${color === "blue" ? "bg-blue-600" : "bg-violet-500"}`
          : n < current ? `w-4 ${color === "blue" ? "bg-blue-300" : "bg-violet-300"}` : "w-4 bg-[#e2e8f0]"}`} />
    ))}
    <span className="text-xs text-[#9ca3af] ml-1">Step {current} of {total}</span>
  </div>
);

const ModalHeader = ({ icon, iconBg, title, step, totalSteps, barColor, onClose }) => (
  <div className="px-7 pt-6 pb-5 border-b border-[#eef2f7] flex items-center justify-between sticky top-0 bg-white z-10">
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md ${iconBg}`}>{icon}</div>
      <div>
        <h2 className="text-lg font-bold text-[#111318]">{title}</h2>
        <StepBar current={step} total={totalSteps} color={barColor} />
      </div>
    </div>
    <IconButton onClick={onClose} size="small" sx={{ border: "1px solid #dbdee6", borderRadius: "8px" }}>
      <Close className="!text-[18px]" />
    </IconButton>
  </div>
);

// ─── Course Details Form (shared, no outcome field) ───────────────────────────
function CourseDetailsForm({ form, setForm, errors, categories, onAddCategory, onAddSubcategory }) {
  const set = (key) => (val) => setForm(f => ({ ...f, [key]: val }));

  const handleCategoryChange = (e) => {
    const value = e.target.value;
    if (value === "__add_new__") {
      onAddCategory && onAddCategory();
    } else {
      set("category")(value);
      set("subcategory")(""); // Reset subcategory when category changes
    }
  };

  const handleSubcategoryChange = (e) => {
    const value = e.target.value;
    if (value === "__add_new__") {
      onAddSubcategory && onAddSubcategory(form.category);
    } else {
      set("subcategory")(value);
    }
  };

  // Get subcategories for selected category
  const selectedCategoryData = categories.find(cat => cat.name === form.category);
  const subcategories = selectedCategoryData?.subcategories || [];

  return (
    <div className="space-y-5">
      <FormField label="Course Title" required error={errors.title}>
        <TextField fullWidth variant="outlined" size="small"
          placeholder="e.g. React Fundamentals for Beginners"
          value={form.title} onChange={(e) => set("title")(e.target.value)} error={!!errors.title}
          InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
          sx={{ "& fieldset": { borderColor: errors.title ? "#ef4444" : "#dbdee6" } }} />
      </FormField>

      <FormField label="Category" required error={errors.category}>
        <FormControl fullWidth size="small" error={!!errors.category}>
          <Select value={form.category} displayEmpty onChange={handleCategoryChange}
            sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.category ? "#ef4444" : "#dbdee6" } }}>
            <MenuItem value="" disabled><span className="text-[#9ca3af]">Select a category...</span></MenuItem>
            {/* Show current value as option even if categories haven't loaded yet */}
            {form.category && !categories.some(c => c.name === form.category) && (
              <MenuItem value={form.category}>{form.category}</MenuItem>
            )}
            {categories && categories.map(cat => (
              <MenuItem key={cat.id || cat.name} value={cat.name}>{cat.name}</MenuItem>
            ))}
            <MenuItem value="__add_new__" sx={{ borderTop: "1px solid #e2e8f0", marginTop: "4px", color: "#2563eb", fontWeight: 600 }}>
              <Add className="!text-[18px] mr-1" /> Add New Category
            </MenuItem>
          </Select>
        </FormControl>
      </FormField>
      {form.category && (
        <FormField label="Subcategory" required error={errors.subcategory}>
          <FormControl fullWidth size="small" error={!!errors.subcategory}>
            <Select value={form.subcategory || ""} displayEmpty onChange={handleSubcategoryChange}
              sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.subcategory ? "#ef4444" : "#dbdee6" } }}>
              <MenuItem value="" disabled><span className="text-[#9ca3af]">Select a subcategory...</span></MenuItem>
              {form.subcategory && !subcategories.some(s => s.name === form.subcategory) && (
                <MenuItem value={form.subcategory}>{form.subcategory}</MenuItem>
              )}
              {subcategories.map(subcat => (
                <MenuItem key={subcat.id || subcat.name} value={subcat.name}>{subcat.name}</MenuItem>
              ))}
              <MenuItem value="__add_new__" sx={{ borderTop: "1px solid #e2e8f0", marginTop: "4px", color: "#2563eb", fontWeight: 600 }}>
                <Add className="!text-[18px] mr-1" /> Add New Subcategory
              </MenuItem>
            </Select>
          </FormControl>
        </FormField>
      )}
      <FormField label="Content Type" required error={errors.contentType}>
        <FormControl fullWidth size="small" error={!!errors.contentType}>
          <Select value={form.contentType || "material"} displayEmpty onChange={(e) => set("contentType")(e.target.value)}
            sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.contentType ? "#ef4444" : "#dbdee6" } }}>
            <MenuItem value="video">Video</MenuItem>
            <MenuItem value="material">Material</MenuItem>
          </Select>
        </FormControl>
      </FormField>
      <FormField label="Course Description" required error={errors.description}>
        <TextField fullWidth variant="outlined" multiline rows={3}
          placeholder="What will learners learn? What topics are covered?"
          value={form.description} onChange={(e) => set("description")(e.target.value)} error={!!errors.description}
          InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
          sx={{ "& fieldset": { borderColor: errors.description ? "#ef4444" : "#dbdee6" } }} />
      </FormField>
      <FormField label="Why do you want to create this course?" required error={errors.reason}
        hint="Explain purpose & value to admin">
        <TextField fullWidth variant="outlined" multiline rows={3}
          placeholder="Explain the purpose, target audience, and value..."
          value={form.reason} onChange={(e) => set("reason")(e.target.value)} error={!!errors.reason}
          InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
          sx={{ "& fieldset": { borderColor: errors.reason ? "#ef4444" : "#dbdee6" } }} />
      </FormField>
      <FormField label="Difficulty Level" required error={errors.difficulty}>
        <FormControl fullWidth size="small" error={!!errors.difficulty}>
          <Select value={form.difficulty || ""} displayEmpty onChange={(e) => set("difficulty")(e.target.value)}
            sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.difficulty ? "#ef4444" : "#dbdee6" } }}>
            <MenuItem value="" disabled><span className="text-[#9ca3af]">Select difficulty level...</span></MenuItem>
            <MenuItem value="Beginner">Beginner</MenuItem>
            <MenuItem value="Intermediate">Intermediate</MenuItem>
            <MenuItem value="Advanced">Advanced</MenuItem>
          </Select>
        </FormControl>
      </FormField>
      <FormField label="Course Outcome" required error={errors.outcome}
        hint="What will learners achieve after completing this course?">
        <TextField fullWidth variant="outlined" multiline rows={3}
          placeholder="e.g. Learners will be able to build a full-stack web application using React and Node.js..."
          value={form.outcome || ""} onChange={(e) => set("outcome")(e.target.value)} error={!!errors.outcome}
          InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
          sx={{ "& fieldset": { borderColor: errors.outcome ? "#ef4444" : "#dbdee6" } }} />
      </FormField>

      {/* Co-owners Field */}
      <div>
        <label className="block text-sm font-semibold text-[#111318] mb-1.5">
          Co-owners <span className="ml-1.5 text-xs font-normal text-[#9ca3af]">(Optional - Add instructors who can edit this course)</span>
        </label>
        {(form.coOwnerEmails || ['']).map((email, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <TextField
              fullWidth
              size="small"
              type="email"
              placeholder="coowner@example.com"
              value={email}
              onChange={(e) => {
                const newEmails = [...(form.coOwnerEmails || [''])];
                newEmails[i] = e.target.value;
                setForm(f => ({ ...f, coOwnerEmails: newEmails }));
              }}
              InputProps={{
                className: "!rounded-xl !bg-[#f8fafc]",
                startAdornment: (
                  <span className="text-[#9ca3af] mr-2">@</span>
                ),
              }}
            />
            {(form.coOwnerEmails || ['']).length > 1 && (
              <IconButton
                onClick={() => {
                  const newEmails = (form.coOwnerEmails || ['']).filter((_, j) => j !== i);
                  setForm(f => ({ ...f, coOwnerEmails: newEmails }));
                }}
                size="small">
                <Delete className="!text-[18px] text-red-500" />
              </IconButton>
            )}
          </div>
        ))}
        <Button
          onClick={() => {
            const newEmails = [...(form.coOwnerEmails || ['']), ''];
            setForm(f => ({ ...f, coOwnerEmails: newEmails }));
          }}
          startIcon={<Add />}
          sx={{
            textTransform: 'none',
            color: '#2563eb',
            fontSize: '13px',
            mt: 1,
          }}
        >
          Add another co-owner
        </Button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
//  COURSE TYPE MODAL
// ═══════════════════════════════════════════════════════════════════════════════
function CourseTypeModal({ open, onClose, onSelectAuthored, onSelectAI }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"
      PaperProps={{ sx: { borderRadius: "24px", overflow: "hidden" } }}
      BackdropProps={{ sx: { backdropFilter: "blur(8px)", backgroundColor: "rgba(0,0,0,0.4)" } }}>
      <DialogContent sx={{ padding: 0 }}>
        <div className="px-7 pt-6 pb-5 border-b border-[#eef2f7] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#111318]">Create a New Course</h2>
            <p className="text-xs text-[#9ca3af] mt-0.5">Choose how you want to build your course</p>
          </div>
          <IconButton onClick={onClose} size="small" sx={{ border: "1px solid #dbdee6", borderRadius: "8px" }}>
            <Close className="!text-[18px]" />
          </IconButton>
        </div>
        <div className="p-6 space-y-3">
          <button onClick={() => { onClose(); onSelectAuthored(); }}
            className="w-full group bg-white rounded-2xl border border-[#e2e8f0] p-5 text-left
              hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200
              active:scale-[0.98] flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-100 transition-colors">
              <Description className="!text-[24px] text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-[#111318] group-hover:text-blue-600 transition-colors">Authored Course</h3>
              <p className="text-xs text-[#6b7280] mt-0.5">Upload docs, videos, or YouTube links per sub-module</p>
              <div className="flex gap-1.5 mt-2">
                {["PDF","PPT","Video","YouTube"].map(t => (
                  <span key={t} className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-600 border border-blue-100">{t}</span>
                ))}
              </div>
            </div>
            <span className="text-[#d1d5db] group-hover:text-blue-400 text-xl flex-shrink-0">→</span>
          </button>

          <button onClick={() => { onClose(); onSelectAI(); }}
            className="w-full group bg-white rounded-2xl border border-[#e2e8f0] p-5 text-left
              hover:border-violet-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200
              active:scale-[0.98] flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center flex-shrink-0 group-hover:bg-violet-100 transition-colors">
              <AutoAwesome className="!text-[24px] text-violet-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-[#111318] group-hover:text-violet-600 transition-colors flex items-center gap-2">
                AI Course Creation
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-50 text-violet-600 border border-violet-200">AI</span>
              </h3>
              <p className="text-xs text-[#6b7280] mt-0.5">Let AI generate course content from your inputs</p>
            </div>
            <span className="text-[#d1d5db] group-hover:text-violet-400 text-xl flex-shrink-0">→</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
//  AUTHORED COURSE MODAL
//  Changes:
//    • No "Course Outcome" field
//    • Each sub-module independently holds doc + video + youtube (all 3 together)
//    • Game selector per module (fetched from backend)
// ═══════════════════════════════════════════════════════════════════════════════

const makeAuthoredSub = () => ({
  title:          "",
  // independent content slots — all three can be filled at the same time
  docFiles:       [],     // Array of File objects (CHANGED: support multiple docs)
  docFileError:   "",
  videoFile:      null,   // File object
  videoFileError: "",
  youtubeUrl:     "",
  youtubeError:   "",
});

const makeAuthoredModule = (idx) => ({
  title:      `Module ${idx + 1}`,
  submodules: [makeAuthoredSub()],
  game:       "",           // selected game name or game object with questions
});

// Helper to migrate old PascalCase game names to snake_case game_id
const migrateGameFormat = (game) => {
  if (!game) return "";

  // If it's already an object with type, use that
  if (typeof game === 'object' && game.type) return game.type;

  // If it's a string, check if it's old PascalCase format and convert
  if (typeof game === 'string') {
    const legacyMap = {
      'CaseStudyGame': 'case_study',
      'DragQuizGame': 'drag_quiz',
      'MazeQuizGame': 'maze_quiz',
      'MemoryQuizGame': 'memory_quiz',
      'ShuffleQuizGame': 'shuffle_quiz'
    };
    return legacyMap[game] || game;
  }

  return "";
};

function AuthoredCourseModal({ open, onClose, onSaveDraft, onSubmit, onSelectCourseViewer, courseCount = 0, initialData = null, availableGames = [], onOpenQuestionManager, categories = [], onAddCategory, onAddSubcategory }) {
  const emptyForm = { title: "", description: "", reason: "", category: "", subcategory: "", difficulty: "", outcome: "", coOwnerEmails: [""], thumbnailFile: null, thumbnail_url: "" };

  // AUTOSAVE: Load saved draft from localStorage on mount
  const loadDraftFromStorage = () => {
    try {
      const saved = localStorage.getItem('authoredCourse_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Only load if saved within last 7 days
        if (Date.now() - parsed.timestamp < 7 * 24 * 60 * 60 * 1000) {
          return parsed.data;
        } else {
          localStorage.removeItem('authoredCourse_draft');
        }
      }
    } catch (e) {
      console.error('[AUTOSAVE] Failed to load draft:', e);
    }
    return null;
  };

  const savedDraft = loadDraftFromStorage();

  const [step, setStep]               = useState(savedDraft?.step || 1);
  const [form, setForm]               = useState(savedDraft?.form || emptyForm);
  const [visibility, setVisibility]   = useState(savedDraft?.visibility || "public");
  const [errors, setErrors]           = useState({});
  const [moduleCount, setModuleCount] = useState(savedDraft?.moduleCount || 1);
  const [modules, setModules]         = useState(savedDraft?.modules || [makeAuthoredModule(0)]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing]   = useState(false);
  const [saveError, setSaveError]     = useState(null);
  const [generatingQuestions, setGeneratingQuestions] = useState({}); // Track which module is generating
  const [modulesWithQuestions, setModulesWithQuestions] = useState({}); // Track which modules have questions
  const [expandedQuestions, setExpandedQuestions] = useState({}); // Track which modules have questions expanded
  const [isLoadingInitialData, setIsLoadingInitialData] = useState(false); // Flag to prevent moduleCount effect from overwriting data
  const [rejectionReason, setRejectionReason] = useState(""); // Store rejection reason separately
  const [subcategories, setSubcategories] = useState([]); // Subcategories for selected category
  const [loadingSubcategories, setLoadingSubcategories] = useState(false);

  // ALL courses now require approval (removed the 3-course exemption)
  // Draft courses can be saved and edited without approval
  const isDraftCourse = initialData && (initialData.status?.toLowerCase() === 'draft' || initialData.id?.toString().startsWith('local_'));
  const needsApproval = !isDraftCourse; // All non-draft courses need approval

  // Pre-fill from a saved draft when "Complete Creation" is clicked
  useEffect(() => {
    if (open && initialData) {
      setIsLoadingInitialData(true); // Set flag to prevent moduleCount effect
      setStep(1);
      setErrors({});
      const coOwnerEmails = initialData.co_owner_emails || initialData.coOwnerEmails;

      // Set rejection reason separately if present
      setRejectionReason(initialData.rejection_reason || initialData.rejectionReason || "");

      setForm({
        title:      initialData.name        || initialData.title || "",
        description: initialData.description || "",
        reason:     initialData.reason      || "",
        category:   initialData.category    || "",
        subcategory: initialData.subcategory || "",
        difficulty: initialData.difficulty  || "",
        outcome:    initialData.outcome     || "",
        coOwnerEmails: (coOwnerEmails && coOwnerEmails.length > 0) ? coOwnerEmails : [""],
        thumbnailFile: null,
        thumbnail_url: initialData.thumbnail_url || initialData.thumbnailUrl || initialData.image || "",
      });

      // Load subcategories if category is set
      if (initialData.category) {
        loadSubcategories(initialData.category);
      }

      // Set visibility from saved data
      setVisibility(initialData.visibility || "public");

      // Reconstruct modules from saved backend data
      const savedMods = initialData.modules || [];
      if (savedMods.length > 0) {
        // IMPORTANT: Set modules BEFORE moduleCount to prevent rebuilding with empty data
        const loadedModules = savedMods.map((m, idx) => ({
          title:      m.title || `Module ${idx + 1}`,
          game:       m.game  || "",
          submodules: (m.submodules || [makeAuthoredSub()]).map((s, sIdx) => {
            // Handle multiple doc file names - check ALL possible field locations
            let savedDocNames = [];

            // Check doc_file_names array first
            if (s.doc_file_names && Array.isArray(s.doc_file_names) && s.doc_file_names.length > 0) {
              savedDocNames = s.doc_file_names;
            }
            // Check doc_file_name string
            else if (s.doc_file_name && s.doc_file_name.trim()) {
              savedDocNames = [s.doc_file_name];
            }
            // Check file_name if type is doc (legacy format)
            else if (s.file_name && s.file_name.trim()) {
              // Could be doc, video, or other - add it
              savedDocNames = [s.file_name];
            }

            // Handle video file name - check both new and old formats
            let savedVideoName = s.video_file_name || "";
            if (!savedVideoName && s.type === 'video' && s.file_name) {
              // Old format: file_name with type='video'
              savedVideoName = s.file_name;
            }

            // Handle YouTube URL - check both new and old formats
            let youtubeUrl = s.youtube_url || s.youtubeUrl || "";
            if (!youtubeUrl && s.url) {
              // Check if URL is a YouTube link
              if (s.url.includes('youtube.com') || s.url.includes('youtu.be')) {
                youtubeUrl = s.url;
              }
            }

            // Filter out empty strings and ensure we have clean data
            savedDocNames = savedDocNames.filter(name => name && name.trim());

            const processedSubmodule = {
              title:          s.title || "",
              docFiles:       [],
              docFileError:   "",
              videoFile:      null,
              videoFileError: "",
              youtubeUrl:     youtubeUrl || "",
              youtubeError:   "",
              _savedDocNames:  savedDocNames,
              _savedVideoName: savedVideoName || "",
            };

            return processedSubmodule;
          }),
        }));

        // Set modules first, then moduleCount
        setModules(loadedModules);
        setModuleCount(savedMods.length);

        // Check which modules already have questions generated
        const questionsState = {};
        savedMods.forEach((m, idx) => {
          // If module has game and game.questions array with items, mark as having questions
          if (m.game && typeof m.game === 'object' && m.game.questions && m.game.questions.length > 0) {
            questionsState[idx] = true;
          }
        });
        setModulesWithQuestions(questionsState);

        // Clear loading flag AFTER React processes the state updates
        // Use setTimeout to ensure this runs after the moduleCount useEffect
        setTimeout(() => {
          setIsLoadingInitialData(false);
        }, 0);
      } else {
        setModuleCount(1);
        setModules([makeAuthoredModule(0)]);
        setIsLoadingInitialData(false);
      }
    } else if (!open) {
      setStep(1); setForm(emptyForm); setErrors({});
      setModuleCount(1); setModules([makeAuthoredModule(0)]);
      setGeneratingQuestions({});
      setModulesWithQuestions({});
      setIsLoadingInitialData(false);
      setRejectionReason("");
    }
  }, [open, initialData]);

  // AUTOSAVE: Save draft to localStorage whenever form data changes
  useEffect(() => {
    if (!open) return; // Only save when modal is open

    const timeoutId = setTimeout(() => {
      try {
        const draftData = {
          timestamp: Date.now(),
          data: {
            step,
            form,
            visibility,
            moduleCount,
            modules: modules.map(m => ({
              ...m,
              // Don't save File objects, only metadata
              submodules: m.submodules.map(s => ({
                ...s,
                docFiles: [], // Clear file objects
                videoFile: null, // Clear file objects
                // Keep saved file names for reference
                _savedDocNames: s._savedDocNames || [],
                _savedVideoName: s._savedVideoName || '',
              }))
            }))
          }
        };
        localStorage.setItem('authoredCourse_draft', JSON.stringify(draftData));
      } catch (e) {
        console.error('[AUTOSAVE] Failed to save draft:', e);
      }
    }, 2000); // Debounce: save 2 seconds after last change

    return () => clearTimeout(timeoutId);
  }, [open, step, form, visibility, moduleCount, modules]);

  useEffect(() => {
    // Skip if we're loading initial data to prevent overwriting
    if (!isLoadingInitialData) {
      setModules(prev => {
        // Only rebuild if we don't already have modules at these indices
        const newModules = Array.from({ length: moduleCount }, (_, i) => {
          if (prev[i]) {
            return prev[i];
          } else {
            return makeAuthoredModule(i);
          }
        });
        return newModules;
      });
    }
  }, [moduleCount]);

  // Load subcategories when category changes
  const loadSubcategories = async (categoryName) => {
    try {
      setLoadingSubcategories(true);
      const category = categories.find(c => c.name === categoryName);
      if (category && category.subcategories) {
        setSubcategories(category.subcategories);
      } else {
        setSubcategories([]);
      }
    } catch (error) {
      console.error('Error loading subcategories:', error);
      setSubcategories([]);
    } finally {
      setLoadingSubcategories(false);
    }
  };

  const handleCategoryChange = (categoryName) => {
    setForm(f => ({ ...f, category: categoryName, subcategory: "" })); // Reset subcategory when category changes
    loadSubcategories(categoryName);
  };

  const validateStep1 = () => {
    const e = {};
    if (!form.title.trim())       e.title       = "Course title is required";
    if (!form.description.trim()) e.description = "Description is required";
    if (!form.category)           e.category    = "Please select a category";
    if (!form.subcategory)        e.subcategory = "Please select a subcategory";
    if (!form.reason.trim())      e.reason      = "Please explain your reason";
    if (!form.difficulty)         e.difficulty  = "Please select a difficulty level";
    if (!form.outcome?.trim())    e.outcome     = "Course outcome is required";
    else if (form.outcome.trim().length < 4) e.outcome = "Course outcome must be at least 4 characters";
    if (!form.thumbnailFile && !form.thumbnail_url) e.thumbnail = "Course thumbnail is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const isValidYT = (url) =>
    /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)[\w-]{11}/.test(url);

  const DOC_EXTS   = [".pdf",".ppt",".pptx",".doc",".docx"];
  const VIDEO_EXTS = [".mp4",".mov",".avi",".mkv",".webm"];

  const updMod  = (mIdx, patch) => setModules(prev => prev.map((m, i) => i === mIdx ? { ...m, ...patch } : m));
  const addSub  = (mIdx) => setModules(prev => prev.map((m, i) => i === mIdx ? { ...m, submodules: [...m.submodules, makeAuthoredSub()] } : m));
  const removeSub = (mIdx, sIdx) => setModules(prev => prev.map((m, i) => i === mIdx ? { ...m, submodules: m.submodules.filter((_, j) => j !== sIdx) } : m));
  const updSub  = (mIdx, sIdx, patch) => setModules(prev => prev.map((m, i) => i === mIdx ? { ...m, submodules: m.submodules.map((s, j) => j === sIdx ? { ...s, ...patch } : s) } : m));

  const handleDocFile = (mIdx, sIdx, files) => {
    if (!files || files.length === 0) return;

    const currentSub = modules[mIdx].submodules[sIdx];
    const validFiles = [];
    let error = "";

    // Validate each file
    for (const file of files) {
      const ext = "." + file.name.split(".").pop().toLowerCase();
      if (!DOC_EXTS.includes(ext)) {
        error = `${file.name}: Only PDF, PPT, PPTX, DOC, DOCX allowed`;
        continue;
      }
      if (file.size > 100 * 1024 * 1024) {
        error = `${file.name}: File must be under 100 MB`;
        continue;
      }
      validFiles.push(file);
    }

    // Add valid files to array
    if (validFiles.length > 0) {
      const newDocFiles = [...(currentSub.docFiles || []), ...validFiles];
      updSub(mIdx, sIdx, { docFiles: newDocFiles, docFileError: error });
    } else {
      updSub(mIdx, sIdx, { docFileError: error });
    }
  };

  const removeDocFile = (mIdx, sIdx, fileIndex) => {
    const currentSub = modules[mIdx].submodules[sIdx];
    const newDocFiles = currentSub.docFiles.filter((_, idx) => idx !== fileIndex);
    updSub(mIdx, sIdx, { docFiles: newDocFiles });
  };

  const handleVideoFile = (mIdx, sIdx, file) => {
    if (!file) return;
    const ext = "." + file.name.split(".").pop().toLowerCase();
    if (!VIDEO_EXTS.includes(ext)) { updSub(mIdx, sIdx, { videoFileError: "Only MP4, MOV, AVI, MKV, WebM allowed" }); return; }
    if (file.size > 2 * 1024 * 1024 * 1024) { updSub(mIdx, sIdx, { videoFileError: "File must be under 2 GB" }); return; }
    updSub(mIdx, sIdx, { videoFile: file, videoFileError: "" });
  };

  const getFileIcon = (file) => {
    if (!file) return null;
    const ext = file.name.split(".").pop().toLowerCase();
    if (["ppt","pptx"].includes(ext)) return <InsertDriveFile className="!text-[16px] text-orange-500" />;
    if (ext === "pdf") return <InsertDriveFile className="!text-[16px] text-red-500" />;
    if (VIDEO_EXTS.map(e=>e.slice(1)).includes(ext)) return <PlayCircle className="!text-[16px] text-violet-500" />;
    return <Description className="!text-[16px] text-blue-500" />;
  };

  // A sub-module is "complete" if it has at least one content item (new or previously saved)
  const isSubComplete = (s) => {
    // Must have a title
    if (!s.title?.trim()) return false;
    // Must have at least one content (doc, video, or youtube)
    return (s.docFiles && s.docFiles.length > 0) || !!s._savedDocNames?.length ||
      !!s.videoFile || !!s._savedVideoName ||
      (s.youtubeUrl?.trim() && !s.youtubeError);
  };

  // Check if module has at least 1 document uploaded
  const moduleHasDocument = (module) => {
    return module.submodules.some(s =>
      (s.docFiles && s.docFiles.length > 0) || (s._savedDocNames && s._savedDocNames.length > 0)
    );
  };

  // Check if "Generate Questions" button should be enabled
  const canGenerateQuestions = (module) => {
    return !!module.game && moduleHasDocument(module);
  };

  const totalSubs    = modules.reduce((a, m) => a + m.submodules.length, 0);
  const completeSubs = modules.reduce((a, m) => a + m.submodules.filter(isSubComplete).length, 0);
  const allComplete  = completeSubs === totalSubs && totalSubs > 0;

  // Handle generate questions with AI
  const handleGenerateQuestions = async (mIdx) => {
    const module = modules[mIdx];

    if (!canGenerateQuestions(module)) {
      alert('Please upload at least one document and select a game to generate questions.');
      return;
    }

    setGeneratingQuestions(prev => ({ ...prev, [mIdx]: true }));

    try {
      // Transform submodules to remove File objects and keep only serializable data
      const serializedSubmodules = module.submodules.map(sub => {
        const docFileNames = [
          ...(sub.docFiles || []).map(f => f.name),
          ...(sub._savedDocNames || [])
        ].filter(Boolean);

        const serialized = {
          title: sub.title || "",
          doc_file_names: docFileNames,
          doc_file_name: docFileNames[0] || "",
          video_file_name: sub.videoFile?.name || sub._savedVideoName || "",
          youtube_url: sub.youtubeUrl || "",
          url: sub.youtubeUrl || "",
          type: sub.type || (docFileNames.length > 0 ? "doc" : sub.videoFile || sub._savedVideoName ? "video" : sub.youtubeUrl ? "youtube" : "doc"),
        };

        return serialized;
      });

      // Extract game type from object or use string directly
      const gameType = typeof module.game === 'object' ? module.game.type : module.game;

      // Call Gemini AI to generate questions directly
      // Works even without saving as draft
      const response = await gameQuestionsAPI.generateGameQuestions({
        courseId: initialData?.id || 'temp', // Use temp ID if not saved yet
        moduleIndex: mIdx,
        gameType: gameType,
        submodulesContent: serializedSubmodules
      });

      // gameQuestionsAPI.generateGameQuestions already unwraps response.data,
      // so `response` is the JSON body. Questions are nested under `data.questions`.
      if (response?.status === 'success') {
        const questions = response?.data?.questions || response?.questions || [];
        updMod(mIdx, {
          game: {
            type: gameType,
            questions: questions,
            display_time: 5
          }
        });
        setModulesWithQuestions(prev => ({ ...prev, [mIdx]: true }));
        alert(`✅ Successfully generated ${questions.length} questions for ${module.title || `Module ${mIdx + 1}`}!`);
      }
    } catch (error) {
      console.error('Error generating questions:', error);
      alert('Failed to generate questions. Please try again.');
    } finally {
      setGeneratingQuestions(prev => ({ ...prev, [mIdx]: false }));
    }
  };

  const buildPayload = (asDraft) => {
    // All non-draft courses now require admin approval
    const autoApprove = false; // Removed the 3-course exemption

    // Auto-detect content type based on uploaded content
    let hasVideos = false;
    let hasYouTube = false;
    let hasDocs = false;

    modules.forEach(m => {
      m.submodules.forEach(s => {
        if (s.videoFile || s._savedVideoName) hasVideos = true;
        if (s.youtubeUrl) hasYouTube = true;
        if ((s.docFiles && s.docFiles.length > 0) || (s._savedDocNames && s._savedDocNames.length > 0)) hasDocs = true;
      });
    });

    let contentType = "material"; // default
    const contentTypes = [hasVideos, hasYouTube, hasDocs].filter(Boolean).length;

    if (contentTypes > 1) {
      contentType = "mixed";
    } else if (hasVideos || hasYouTube) {
      contentType = "video";
    } else if (hasDocs) {
      contentType = "material";
    }

    return {
      ...form,
      moduleCount,
      visibility,
      content_type: contentType,
      status: asDraft ? "draft" : (autoApprove ? "published" : "pending"),
      published: asDraft ? false : autoApprove,
      modules: modules.map(m => ({
        title: m.title,
        game:  m.game || "",
        submodules: m.submodules.map(s => {
          // Collect all doc file names (new + saved)
          const docFileNames = [
            ...(s.docFiles || []).map(f => f.name),
            ...(s._savedDocNames || [])
          ];

          return {
            title:           s.title,
            doc_file_names:  docFileNames,  // CHANGED: Array of file names
            video_file_name: s.videoFile?.name || s._savedVideoName || "",
            youtube_url:     s.youtubeUrl      || "",
            // legacy compat (use first doc if multiple)
            doc_file_name:   docFileNames[0] || "",
            type:      docFileNames.length > 0 ? "doc" : s.videoFile || s._savedVideoName ? "video" : s.youtubeUrl ? "youtube" : "doc",
            url:       s.youtubeUrl || "",
            file_name: docFileNames[0] || s.videoFile?.name || s._savedVideoName || "",
          };
        }),
      })),
    };
  };

  const handleSubmit = async (asDraft) => {
    if (!allComplete && !asDraft) return;

    // Validate thumbnail before proceeding
    if (!form.thumbnailFile && !form.thumbnail_url) {
      setSaveError("Course thumbnail is required. Please go back to Step 1 and upload a thumbnail.");
      return;
    }

    // Set appropriate loading state
    if (asDraft) {
      setSavingDraft(true);
    } else {
      setPublishing(true);
    }
    setSaveError(null);

    try {
      let thumbnailUrl = form.thumbnail_url || "";

      // Upload thumbnail if a new file was selected
      if (form.thumbnailFile) {
        try {
          const uploadResponse = await instructorCoursesAPI.uploadThumbnail(
            form.thumbnailFile,
            initialData?.id || null
          );
          if (uploadResponse.status === 'success' && uploadResponse.data?.url) {
            thumbnailUrl = uploadResponse.data.url;
          }
        } catch (uploadError) {
          console.error('❌ Thumbnail upload failed:', uploadError);
          alert('Failed to upload thumbnail: ' + (uploadError.response?.data?.detail || uploadError.message));
          // Continue without thumbnail - don't block course creation
        }
      }

      // ── Upload submodule doc and video files ─────────────────────────────
      // Build a deep copy of modules with uploaded file URLs filled in
      const courseId = initialData?.id || null;
      const modulesWithUrls = await Promise.all(
        modules.map(async (m, mIdx) => {
          const subsWithUrls = await Promise.all(
            m.submodules.map(async (s, sIdx) => {
              let docUrl = s._savedDocUrl || "";          // already-uploaded URL
              let videoUrl = s._savedVideoUrl || "";      // already-uploaded URL

              // Upload new doc files (use first new doc file; multiple names preserved separately)
              if (s.docFiles && s.docFiles.length > 0) {
                try {
                  const res = await instructorCoursesAPI.uploadSubmoduleFile(
                    s.docFiles[0], courseId, `m${mIdx}`
                  );
                  if (res.status === 'success' && res.data?.url) {
                    docUrl = res.data.url;
                  }
                } catch (e) {
                  console.error(`❌ Doc upload failed for m${mIdx}/s${sIdx}:`, e);
                }
              }

              // Upload new video file
              if (s.videoFile) {
                try {
                  const res = await instructorCoursesAPI.uploadVideoFile(
                    s.videoFile, courseId, `m${mIdx}`
                  );
                  if (res.status === 'success' && res.data?.url) {
                    videoUrl = res.data.url;
                  }
                } catch (e) {
                  console.error(`❌ Video upload failed for m${mIdx}/s${sIdx}:`, e);
                }
              }

              return { ...s, _uploadedDocUrl: docUrl, _uploadedVideoUrl: videoUrl };
            })
          );
          return { ...m, submodules: subsWithUrls };
        })
      );

      // Build payload using the URL-enriched modules
      const docFileNamesForModule = (s) => [
        ...(s.docFiles || []).map(f => f.name),
        ...(s._savedDocNames || [])
      ];

      const enrichedPayload = {
        ...buildPayload(asDraft),
        thumbnail_url: thumbnailUrl,
        modules: modulesWithUrls.map(m => ({
          title: m.title,
          game:  m.game || "",
          submodules: m.submodules.map(s => {
            const docFileNames = docFileNamesForModule(s);
            const docUrl  = s._uploadedDocUrl  || s._savedDocUrl  || "";
            const videoUrl = s._uploadedVideoUrl || s._savedVideoUrl || "";
            const youtubeUrl = s.youtubeUrl || "";
            // `url` is the primary playback/download URL the learner view uses
            const primaryUrl = youtubeUrl || docUrl || videoUrl || "";
            const subType = youtubeUrl ? "youtube"
                          : videoUrl  ? "video"
                          : docUrl    ? "doc"
                          : "doc";
            return {
              title:           s.title,
              type:            subType,
              url:             primaryUrl,
              youtube_url:     youtubeUrl,
              doc_file_names:  docFileNames,
              doc_file_name:   docFileNames[0] || "",
              video_file_name: s.videoFile?.name || s._savedVideoName || "",
              video_url:       videoUrl,
              doc_url:         docUrl,
              file_name:       docFileNames[0] || s.videoFile?.name || s._savedVideoName || "",
              content:         s.content || "",
            };
          }),
        })),
      };

      if (asDraft) {
        await onSaveDraft(enrichedPayload);
      } else {
        await onSubmit(enrichedPayload);
        // Clear autosaved draft on successful publish
        try {
          localStorage.removeItem('authoredCourse_draft');
        } catch (e) {
          console.error('[AUTOSAVE] Failed to clear draft:', e);
        }
      }

      // Only close if save was successful
      onClose();
    } catch (err) {
      console.error('Save failed:', err);
      setSaveError(err.response?.data?.message || err.message || 'Failed to save course. Please try again.');
    } finally {
      // Clear appropriate loading state
      if (asDraft) {
        setSavingDraft(false);
      } else {
        setPublishing(false);
      }
    }
  };


  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg"
      PaperProps={{ sx: { borderRadius: "24px", overflow: "hidden" } }}
      BackdropProps={{ sx: { backdropFilter: "blur(8px)", backgroundColor: "rgba(0,0,0,0.4)" } }}>
      <DialogContent sx={{ padding: 0, maxHeight: "92vh", overflowY: "auto" }}>
        <ModalHeader
          icon={<Description className="!text-[20px] text-white" />}
          iconBg="bg-gradient-to-br from-blue-500 to-blue-600 shadow-blue-200"
          title={step === 1 ? "Course Details" : "Modules & Content"}
          step={step} totalSteps={2} barColor="blue" onClose={onClose}
        />

        {/* Step 1 */}
        {step === 1 && (
          <>
            <div className="px-7 py-6 pb-24">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <FormField label="Course Title" required error={errors.title}>
                  <TextField fullWidth variant="outlined" size="small"
                    placeholder="e.g. React Fundamentals for Beginners"
                    value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} error={!!errors.title}
                    InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                    sx={{ "& fieldset": { borderColor: errors.title ? "#ef4444" : "#dbdee6" } }} />
                </FormField>

                <FormField label="Category" required error={errors.category}>
                  <FormControl fullWidth size="small" error={!!errors.category}>
                    <Select value={form.category} displayEmpty onChange={(e) => {
                      const value = e.target.value;
                      if (value === "__add_new__") {
                        onAddCategory && onAddCategory();
                      } else {
                        handleCategoryChange(value);
                      }
                    }}
                      sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.category ? "#ef4444" : "#dbdee6" } }}>
                      <MenuItem value="" disabled><span className="text-[#9ca3af]">Select a category...</span></MenuItem>
                      {/* Show current value as option even if categories haven't loaded yet */}
                      {form.category && !categories.some(c => c.name === form.category) && (
                        <MenuItem value={form.category}>{form.category}</MenuItem>
                      )}
                      {categories && categories.map(cat => (
                        <MenuItem key={cat.id || cat.name} value={cat.name}>{cat.name}</MenuItem>
                      ))}
                      <MenuItem value="__add_new__" sx={{ borderTop: "1px solid #e2e8f0", marginTop: "4px", color: "#2563eb", fontWeight: 600 }}>
                        <Add className="!text-[18px] mr-1" /> Add New Category
                      </MenuItem>
                    </Select>
                  </FormControl>
                </FormField>

                {/* Subcategory Field */}
                {form.category && (
                  <FormField label="Subcategory" required error={errors.subcategory}>
                    <FormControl fullWidth size="small" error={!!errors.subcategory}>
                      <Select
                        value={form.subcategory || ""}
                        displayEmpty
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === "__add_new__") {
                            // ✅ FIX: Pass the current category to subcategory creation
                            onAddSubcategory && onAddSubcategory(form.category);
                          } else {
                            setForm(f => ({ ...f, subcategory: value }));
                          }
                        }}
                        disabled={loadingSubcategories}
                        sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.subcategory ? "#ef4444" : "#dbdee6" } }}>
                        <MenuItem value="" disabled><span className="text-[#9ca3af]">Select a subcategory...</span></MenuItem>
                        {form.subcategory && !subcategories.some(s => s.name === form.subcategory) && (
                          <MenuItem value={form.subcategory}>{form.subcategory}</MenuItem>
                        )}
                        {subcategories.map(subcat => (
                          <MenuItem key={subcat.id || subcat.name} value={subcat.name}>{subcat.name}</MenuItem>
                        ))}
                        <MenuItem value="__add_new__" sx={{ borderTop: "1px solid #e2e8f0", marginTop: "4px", color: "#7c3aed", fontWeight: 600 }}>
                          <Add className="!text-[18px] mr-1" /> Add New Subcategory
                        </MenuItem>
                      </Select>
                    </FormControl>
                    {loadingSubcategories && <p className="text-xs text-[#9ca3af] mt-1">Loading subcategories...</p>}
                  </FormField>
                )}

                <FormField label="Difficulty Level" required error={errors.difficulty}>
                  <FormControl fullWidth size="small" error={!!errors.difficulty}>
                    <Select value={form.difficulty || ""} displayEmpty onChange={(e) => setForm(f => ({ ...f, difficulty: e.target.value }))}
                      sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.difficulty ? "#ef4444" : "#dbdee6" } }}>
                      <MenuItem value="" disabled><span className="text-[#9ca3af]">Select difficulty level...</span></MenuItem>
                      <MenuItem value="Beginner">Beginner</MenuItem>
                      <MenuItem value="Intermediate">Intermediate</MenuItem>
                      <MenuItem value="Advanced">Advanced</MenuItem>
                    </Select>
                  </FormControl>
                </FormField>

                <FormField label="Visibility" required error={errors.visibility}>
                  <FormControl fullWidth size="small" error={!!errors.visibility}>
                    <Select value={form.visibility || "public"} displayEmpty onChange={(e) => setForm(f => ({ ...f, visibility: e.target.value }))}
                      sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", "& fieldset": { borderColor: errors.visibility ? "#ef4444" : "#dbdee6" } }}>
                      <MenuItem value="public">
                        <div className="flex items-center gap-2">
                          <Public className="!text-[16px] text-green-600" />
                          <div>
                            <div className="text-sm font-semibold">Public</div>
                            <div className="text-xs text-gray-500">Visible to all - learners can enroll</div>
                          </div>
                        </div>
                      </MenuItem>
                      <MenuItem value="private">
                        <div className="flex items-center gap-2">
                          <Lock className="!text-[16px] text-orange-600" />
                          <div>
                            <div className="text-sm font-semibold">Private</div>
                            <div className="text-xs text-gray-500">Assignable only - not in browse page</div>
                          </div>
                        </div>
                      </MenuItem>
                    </Select>
                  </FormControl>
                </FormField>

                {/* Thumbnail Upload */}
                <FormField label="Course Thumbnail" required error={errors.thumbnail} hint="Recommended: 1280x720px">
                  {form.thumbnail_url && !form.thumbnailFile && (
                    <div className="mb-2">
                      <img
                        src={resolveUrl(form.thumbnail_url)}
                        alt="Current thumbnail"
                        className="w-32 h-20 object-cover rounded-lg border border-gray-200"
                      />
                      <p className="text-xs text-gray-500 mt-1">Current thumbnail</p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setForm(f => ({ ...f, thumbnailFile: file }));
                        setErrors(prev => ({ ...prev, thumbnail: "" }));
                      }
                    }}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  {form.thumbnailFile && (
                    <p className="text-xs text-green-600 mt-1">✓ {form.thumbnailFile.name} (will replace current)</p>
                  )}
                </FormField>

                <div className="md:col-span-2">
                  <FormField label="Course Description" required error={errors.description}>
                    <TextField fullWidth variant="outlined" multiline rows={3}
                      placeholder="What will learners learn? What topics are covered?"
                      value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} error={!!errors.description}
                      InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                      sx={{ "& fieldset": { borderColor: errors.description ? "#ef4444" : "#dbdee6" } }} />
                  </FormField>
                </div>

                {/* Rejection Reason Banner */}
                {rejectionReason && (
                  <div className="md:col-span-2">
                    <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0">
                          <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-sm font-bold text-red-800 mb-1">Course Rejected by Admin</h3>
                          <p className="text-sm text-red-700">{rejectionReason}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="md:col-span-2">
                  <FormField label="Why do you want to create this course?" required error={errors.reason}
                    hint="Explain purpose & value to admin">
                    <TextField fullWidth variant="outlined" multiline rows={3}
                      placeholder="Explain the purpose, target audience, and value..."
                      value={form.reason} onChange={(e) => setForm(f => ({ ...f, reason: e.target.value }))} error={!!errors.reason}
                      InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                      sx={{ "& fieldset": { borderColor: errors.reason ? "#ef4444" : "#dbdee6" } }} />
                  </FormField>
                </div>

                <div className="md:col-span-2">
                  <FormField label="Course Outcome" required error={errors.outcome}
                    hint="What will learners achieve after completing this course?">
                    <TextField fullWidth variant="outlined" multiline rows={3}
                      placeholder="e.g. Learners will be able to build a full-stack web application using React and Node.js..."
                      value={form.outcome || ""} onChange={(e) => setForm(f => ({ ...f, outcome: e.target.value }))} error={!!errors.outcome}
                      InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                      sx={{ "& fieldset": { borderColor: errors.outcome ? "#ef4444" : "#dbdee6" } }} />
                  </FormField>
                </div>

                {/* Co-owner Emails */}
                <div className="md:col-span-2" style={{ minHeight: "100px" }}>
                  <label className="block text-sm font-semibold text-[#111318] mb-2">
                    Co-owners (Optional)
                    <span className="ml-1.5 text-xs font-normal text-[#9ca3af]">Add instructors who can help manage this course</span>
                  </label>
                  <div className="space-y-3" style={{ backgroundColor: "#f0f0f0", padding: "10px" }}>
                    {(form.coOwnerEmails || [""]).map((email, idx) => (
                      <div key={idx} className="flex gap-2 items-start">
                        <div className="flex-1">
                          <TextField
                            fullWidth
                            variant="outlined"
                            size="small"
                            placeholder="instructor@example.com"
                            value={email || ""}
                            onChange={(e) => {
                              const updated = [...(form.coOwnerEmails || [""])];
                              updated[idx] = e.target.value;
                              setForm(f => ({ ...f, coOwnerEmails: updated }));
                            }}
                            sx={{
                              "& .MuiOutlinedInput-root": {
                                borderRadius: "12px",
                                backgroundColor: "#f8fafc",
                              },
                              "& fieldset": {
                                borderColor: "#dbdee6"
                              }
                            }}
                          />
                        </div>
                        {idx === (form.coOwnerEmails || [""]).length - 1 ? (
                          <Button
                            variant="outlined"
                            onClick={() => setForm(f => ({ ...f, coOwnerEmails: [...(f.coOwnerEmails || [""]), ""] }))}
                            sx={{
                              borderRadius: "10px",
                              minWidth: "40px",
                              height: "40px",
                              borderColor: "#dbdee6",
                              "&:hover": {
                                borderColor: "#2463eb",
                                backgroundColor: "#eff6ff"
                              }
                            }}
                          >
                            <Add sx={{ fontSize: 20 }} />
                          </Button>
                        ) : (
                          <Button
                            variant="outlined"
                            color="error"
                            onClick={() => {
                              const updated = (form.coOwnerEmails || [""]).filter((_, i) => i !== idx);
                              setForm(f => ({ ...f, coOwnerEmails: updated.length ? updated : [""] }));
                            }}
                            sx={{
                              borderRadius: "10px",
                              minWidth: "40px",
                              height: "40px"
                            }}
                          >
                            <Close sx={{ fontSize: 20 }} />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-7 pb-7 pt-3 border-t border-[#eef2f7] flex gap-3 sticky bottom-0 bg-white mt-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
              <Button variant="outlined" onClick={onClose} sx={{ borderRadius: "12px", textTransform: "none", px: 3, borderColor: "#dbdee6", color: "#616e89" }}>Cancel</Button>
              <Button fullWidth variant="contained" onClick={() => { if (validateStep1()) setStep(2); }}
                sx={{ borderRadius: "12px", textTransform: "none", py: 1.5, backgroundColor: "#2463eb", "&:hover": { backgroundColor: "#1d4ed8" } }}>
                Next: Add Modules →
              </Button>
            </div>
          </>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <>
            <div className="px-6 py-5 space-y-5">
              {/* Module count */}
              <div>
                <label className="block text-sm font-semibold text-[#374151] mb-1.5">Number of Modules</label>
                <FormControl fullWidth size="small">
                  <Select value={moduleCount} onChange={(e) => setModuleCount(Number(e.target.value))}
                    sx={{ borderRadius: "12px", backgroundColor: "#f8fafc", fontSize: "14px", "& fieldset": { borderColor: "#e2e8f0" } }}>
                    {[1,2,3,4,5,6,7,8,9,10].map(n => <MenuItem key={n} value={n}>{n} Module{n > 1 ? "s" : ""}</MenuItem>)}
                  </Select>
                </FormControl>
                <p className="text-xs text-[#9ca3af] mt-1">{totalSubs} sub-module{totalSubs !== 1 ? "s" : ""} total</p>
              </div>

              {/* Module blocks */}
              {modules.map((mod, mIdx) => (
                <div key={mIdx} className="rounded-2xl border border-[#e2e8f0] overflow-hidden">
                  {/* Module header */}
                  <div className="flex items-center gap-3 px-4 py-3 bg-[#f6f8fc] border-b border-[#e2e8f0]">
                    <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{mIdx + 1}</span>
                    <TextField fullWidth size="small" variant="outlined"
                      placeholder={`Module ${mIdx + 1} title`} value={mod.title}
                      onChange={(e) => updMod(mIdx, { title: e.target.value })}
                      InputProps={{ className: "!rounded-xl !bg-white" }}
                      sx={{ "& fieldset": { borderColor: "#e2e8f0" }, "& .MuiInputBase-input": { fontSize: "13px", fontWeight: 600, padding: "7px 12px" } }} />
                    <span className="text-[10px] font-medium text-[#9ca3af] bg-white border border-[#e2e8f0] rounded-lg px-2 py-1 whitespace-nowrap flex-shrink-0">{mod.submodules.length} sub</span>
                  </div>

                  {/* Sub-modules */}
                  <div className="bg-white divide-y divide-[#f6f8fc]">
                    {mod.submodules.map((sub, sIdx) => (
                      <div key={sIdx} className={`px-4 pt-3 pb-4 space-y-2.5 ${sIdx % 2 === 0 ? 'bg-white' : 'bg-blue-50/30'}`}>
                        {/* Sub title + remove */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-100 rounded-md px-1.5 py-0.5 flex-shrink-0 whitespace-nowrap">
                            Sub {sIdx + 1}
                          </span>
                          <TextField fullWidth size="small" variant="outlined"
                            placeholder={`Sub-module ${sIdx + 1} title`} value={sub.title}
                            onChange={(e) => updSub(mIdx, sIdx, { title: e.target.value })}
                            InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                            sx={{ "& fieldset": { borderColor: "#e2e8f0" }, "& .MuiInputBase-input": { fontSize: "12px", padding: "6px 12px" } }} />
                          {mod.submodules.length > 1 && (
                            <button onClick={() => removeSub(mIdx, sIdx)}
                              className="w-6 h-6 rounded-lg bg-[#f6f8fc] border border-[#e2e8f0] text-[#d1d5db] hover:text-red-400 hover:border-red-200 hover:bg-red-50 transition-all flex items-center justify-center flex-shrink-0">
                              <Close className="!text-[13px]" />
                            </button>
                          )}
                        </div>

                        {/* ── 3-COLUMN LAYOUT: Documents | Video | YouTube ── */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* ── DOCUMENTS COLUMN ── */}
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                              <Description className="!text-[12px] text-blue-500" /> Documents
                            </p>

                            {/* Show uploaded documents - compact list */}
                            <div className="space-y-1 max-h-[200px] overflow-y-auto">
                              {(sub.docFiles || []).map((file, fileIdx) => (
                                <div key={fileIdx} className="flex items-center gap-1.5 px-2 py-1.5 bg-green-50 rounded-lg border border-green-200">
                                  {getFileIcon(file)}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-[10px] font-semibold text-[#111318] truncate">{file.name}</p>
                                    <p className="text-[9px] text-[#9ca3af]">{(file.size/1024/1024).toFixed(1)} MB</p>
                                  </div>
                                  <button onClick={() => removeDocFile(mIdx,sIdx,fileIdx)} className="text-[#d1d5db] hover:text-red-400">
                                    <Close className="!text-[12px]" />
                                  </button>
                                </div>
                              ))}

                              {/* Show previously saved documents */}
                              {(sub._savedDocNames || []).map((fileName, fileIdx) => (
                                <div key={`saved-${fileIdx}`} className="flex items-center gap-1.5 px-2 py-1.5 bg-blue-50 rounded-lg border border-blue-200">
                                  <InsertDriveFile className="!text-[14px] text-blue-500" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-[10px] font-semibold text-blue-700 truncate">{fileName}</p>
                                    <p className="text-[9px] text-blue-600">Existing file</p>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const updatedSavedDocs = (sub._savedDocNames || []).filter((_, i) => i !== fileIdx);
                                      updSub(mIdx, sIdx, { _savedDocNames: updatedSavedDocs });
                                    }}
                                    className="text-[#d1d5db] hover:text-red-400"
                                  >
                                    <Close className="!text-[12px]" />
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Add document button - MULTIPLE selection enabled */}
                            <div
                              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-dashed cursor-pointer transition-all
                                ${sub.docFileError ? "border-red-300 bg-red-50" : "border-[#dde3ef] bg-[#fafbff] hover:border-blue-300 hover:bg-blue-50/30"}`}
                              onClick={() => {
                                const inp = document.createElement("input");
                                inp.type="file";
                                inp.multiple = true; // ENABLE MULTIPLE SELECTION
                                inp.accept=".pdf,.ppt,.pptx,.doc,.docx";
                                inp.onchange=(e)=>handleDocFile(mIdx,sIdx,Array.from(e.target.files));
                                inp.click();
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => { e.preventDefault(); handleDocFile(mIdx,sIdx,Array.from(e.dataTransfer.files)); }}>
                              <CloudUpload className="!text-[14px] text-[#9ca3af]" />
                              <p className="text-[9px] text-[#9ca3af]">
                                {(sub.docFiles?.length > 0 || sub._savedDocNames?.length > 0)
                                  ? '+ Add more'
                                  : 'Upload (PDF·PPT·DOC)'}
                              </p>
                            </div>
                            {sub.docFileError && <p className="text-[9px] text-red-500">⚠ {sub.docFileError}</p>}
                          </div>

                          {/* ── VIDEO COLUMN ── */}
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                              <PlayCircle className="!text-[12px] text-violet-500" /> Video
                            </p>
                            {!sub.videoFile && !sub._savedVideoName ? (
                              <div
                                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-dashed cursor-pointer transition-all
                                  ${sub.videoFileError ? "border-red-300 bg-red-50" : "border-[#dde3ef] bg-[#fafbff] hover:border-violet-300 hover:bg-violet-50/20"}`}
                                onClick={() => { const inp = document.createElement("input"); inp.type="file"; inp.accept=".mp4,.mov,.avi,.mkv,.webm"; inp.onchange=(e)=>handleVideoFile(mIdx,sIdx,e.target.files[0]); inp.click(); }}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => { e.preventDefault(); handleVideoFile(mIdx,sIdx,e.dataTransfer.files[0]); }}>
                                <VideoLibrary className="!text-[14px] text-[#9ca3af]" />
                                <p className="text-[9px] text-[#9ca3af]">Upload (MP4·MOV·AVI)</p>
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 px-2 py-1.5 bg-violet-50 rounded-lg border border-violet-200">
                                  <PlayCircle className="!text-[14px] text-violet-500" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-[10px] font-semibold text-[#111318] truncate">{sub.videoFile?.name || sub._savedVideoName}</p>
                                    {sub.videoFile ? (
                                      <p className="text-[9px] text-[#9ca3af]">{(sub.videoFile.size/1024/1024).toFixed(0)} MB</p>
                                    ) : (
                                      <p className="text-[9px] text-violet-600">Existing file</p>
                                    )}
                                  </div>
                                  <button
                                    onClick={() => updSub(mIdx, sIdx, { videoFile: null, _savedVideoName: "", videoFileError: "" })}
                                    className="text-[#d1d5db] hover:text-red-400"
                                  >
                                    <Close className="!text-[12px]" />
                                  </button>
                                </div>
                                {/* Replace video button */}
                                <div
                                  className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-dashed cursor-pointer transition-all border-[#dde3ef] bg-[#fafbff] hover:border-violet-300 hover:bg-violet-50/20"
                                  onClick={() => { const inp = document.createElement("input"); inp.type="file"; inp.accept=".mp4,.mov,.avi,.mkv,.webm"; inp.onchange=(e)=>handleVideoFile(mIdx,sIdx,e.target.files[0]); inp.click(); }}
                                >
                                  <VideoLibrary className="!text-[14px] text-[#9ca3af]" />
                                  <p className="text-[9px] text-[#9ca3af]">Replace video</p>
                                </div>
                              </div>
                            )}
                            {sub.videoFileError && <p className="text-[9px] text-red-500">⚠ {sub.videoFileError}</p>}
                          </div>

                          {/* ── YOUTUBE COLUMN ── */}
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                              <YouTube className="!text-[12px] text-red-500" /> YouTube
                            </p>
                            <TextField fullWidth size="small" variant="outlined"
                              placeholder="youtube.com/watch?v=..."
                              value={sub.youtubeUrl}
                              onChange={(e) => {
                                const v = e.target.value;
                                updSub(mIdx,sIdx,{ youtubeUrl: v, youtubeError: v && !isValidYT(v) ? "Invalid URL" : "" });
                              }}
                              error={!!sub.youtubeError}
                              InputProps={{
                                startAdornment: <InputAdornment position="start"><YouTube className="!text-[14px] text-red-500" /></InputAdornment>,
                                className: "!rounded-lg !bg-[#f8fafc]",
                              }}
                              sx={{ "& fieldset": { borderColor: sub.youtubeError ? "#ef4444" : "#e2e8f0" }, "& .MuiInputBase-input": { fontSize: "11px", padding: "6px 8px" } }} />
                            {sub.youtubeError && <p className="text-[9px] text-red-500">⚠ {sub.youtubeError}</p>}
                            {sub.youtubeUrl && !sub.youtubeError && isValidYT(sub.youtubeUrl) && (
                              <div className="flex items-center gap-1 px-2 py-1 bg-green-50 rounded-lg border border-green-200">
                                <CheckCircle className="!text-[11px] text-green-500" />
                                <span className="text-[9px] text-green-700 font-medium">Valid ✓</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add sub-module */}
                  <button onClick={() => addSub(mIdx)}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-blue-500 hover:bg-blue-50 transition-colors border-t border-[#e2e8f0]">
                    <Add className="!text-[14px]" /> Add Sub-module
                  </button>

                  {/* ── GAME selector per module ── */}
                  <div className="px-4 py-3 bg-[#fafbff] border-t border-[#e2e8f0]">
                    <div className="flex items-center gap-2">
                      <SportsEsports className="!text-[18px] text-[#616e89]" />
                      <label className="text-xs font-semibold text-[#374151] flex-shrink-0">Add Game</label>
                      <FormControl fullWidth size="small">
                        <Select
                          value={migrateGameFormat(mod.game)}
                          displayEmpty
                          onChange={(e) => updMod(mIdx, { game: e.target.value })}
                          sx={{ borderRadius: "10px", backgroundColor: "#f8fafc", fontSize: "12px", "& fieldset": { borderColor: "#e2e8f0" } }}>
                          <MenuItem value=""><span className="text-[#9ca3af]">No game (optional)</span></MenuItem>
                          {availableGames.map(g => (
                            <MenuItem key={g.game_id || g} value={g.game_id || g}>
                              {g.game_name || (typeof g === 'string' ? g.replace(/([A-Z])/g, ' $1').trim() : g)}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </div>
                    {mod.game && (
                      <div className="mt-2 ml-6 flex items-center gap-2">
                        <p className="text-[10px] text-violet-600 font-medium">
                          ✓ {(() => {
                            const gameType = migrateGameFormat(mod.game);
                            const foundGame = availableGames.find(g => (g.game_id || g) === gameType);
                            return foundGame?.game_name || gameType;
                          })()} selected
                        </p>

                        {/* Show Generate Questions or Manage Questions based on state */}
                        {!modulesWithQuestions[mIdx] ? (
                          <button
                            type="button"
                            onClick={() => handleGenerateQuestions(mIdx)}
                            disabled={!canGenerateQuestions(mod) || generatingQuestions[mIdx]}
                            className={`px-2 py-1 text-[10px] font-semibold rounded-lg flex items-center gap-1 transition-colors
                              ${canGenerateQuestions(mod) && !generatingQuestions[mIdx]
                                ? 'bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 hover:border-violet-300'
                                : 'bg-gray-50 text-gray-400 border border-gray-200 cursor-not-allowed'
                              }`}
                          >
                            {generatingQuestions[mIdx] ? (
                              <>
                                <CircularProgress size={12} sx={{ color: '#8b5cf6' }} />
                                Generating...
                              </>
                            ) : (
                              <>
                                <AutoAwesome className="!text-[12px]" />
                                Generate Questions
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              // The question manager reads/writes persisted questions in MongoDB,
                              // so it only works after the course has been saved at least once.
                              if (!initialData?.id) {
                                alert('Please save the course as draft first to manage questions.');
                                return;
                              }
                              if (onOpenQuestionManager) {
                                onOpenQuestionManager({
                                  courseId: initialData.id,
                                  moduleIndex: mIdx,
                                  moduleTitle: mod.title || `Module ${mIdx + 1}`
                                });
                              }
                            }}
                            className="px-2 py-1 text-[10px] font-semibold rounded-lg bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 hover:border-green-300 transition-colors flex items-center gap-1"
                          >
                            <Settings className="!text-[12px]" />
                            Manage Questions
                          </button>
                        )}

                        {/* Show hint if requirements not met */}
                        {!canGenerateQuestions(mod) && (
                          <p className="text-[9px] text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200">
                            {!moduleHasDocument(mod) ? '⚠ Upload at least 1 document' : '⚠ Select a game'}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Expandable Questions Section */}
                    {modulesWithQuestions[mIdx] && mod.game && typeof mod.game === 'object' && mod.game.questions && mod.game.questions.length > 0 && (
                      <div className="mt-3 ml-6">
                        <button
                          type="button"
                          onClick={() => setExpandedQuestions(prev => ({ ...prev, [mIdx]: !prev[mIdx] }))}
                          className="flex items-center gap-2 px-3 py-2 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg transition-colors"
                        >
                          {expandedQuestions[mIdx] ? (
                            <ExpandLess className="!text-[14px] text-green-600" />
                          ) : (
                            <ExpandMore className="!text-[14px] text-green-600" />
                          )}
                          <span className="text-[11px] font-semibold text-green-700">
                            {expandedQuestions[mIdx] ? 'Hide' : 'View'} Generated Questions ({mod.game.questions.length})
                          </span>
                        </button>

                        {expandedQuestions[mIdx] && (
                          <div className="mt-2 space-y-3 bg-white border border-green-200 rounded-lg p-3">
                            {mod.game.questions.map((q, qIdx) => (
                              <div key={qIdx} className="pb-3 border-b border-gray-100 last:border-0 last:pb-0">
                                <div className="flex items-start gap-2 mb-2">
                                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold flex items-center justify-center">
                                    {qIdx + 1}
                                  </span>
                                  <p className="text-[11px] font-semibold text-gray-800 flex-1">
                                    {q.question}
                                  </p>
                                </div>
                                <div className="ml-7 space-y-1.5">
                                  {q.options && q.options.map((opt, oIdx) => {
                                    const isCorrect = q.correct_answer === opt;
                                    return (
                                      <div
                                        key={oIdx}
                                        className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-[10px] ${
                                          isCorrect
                                            ? 'bg-green-50 border border-green-300 text-green-800 font-semibold'
                                            : 'bg-gray-50 border border-gray-200 text-gray-700'
                                        }`}
                                      >
                                        <span className={`flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                                          isCorrect ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'
                                        }`}>
                                          {String.fromCharCode(65 + oIdx)}
                                        </span>
                                        <span className="flex-1">{opt}</span>
                                        {isCorrect && (
                                          <CheckCircle className="!text-[12px] text-green-600" />
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Progress */}
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <div className="flex justify-between text-xs text-[#616e89] mb-1.5">
                  <span>Sub-modules with content</span>
                  <span className="font-bold text-[#111318]">{completeSubs} / {totalSubs}</span>
                </div>
                <LinearProgress variant="determinate" value={totalSubs > 0 ? (completeSubs / totalSubs) * 100 : 0}
                  sx={{ height: 5, borderRadius: 3, backgroundColor: "#e2e8f0", "& .MuiLinearProgress-bar": { borderRadius: 3, backgroundColor: "#2463eb" } }} />
              </div>
            </div>

            {/* Error Display */}
            {saveError && (
              <div className="mx-6 mb-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                <p className="text-sm text-red-600 flex items-center gap-2">
                  <span className="text-red-500">⚠</span>
                  {saveError}
                </p>
              </div>
            )}

            <div className="px-6 pb-4 pt-3 border-t border-[#eef2f7] sticky bottom-0 bg-white">
              {/* Single Row: Visibility + Buttons */}
              <div className="flex items-center justify-between gap-3">
                {/* Visibility Dropdown */}
                <div className="flex items-center gap-2">
                  <label className="text-sm font-semibold text-[#111318]">Visibility:</label>
                  <FormControl size="small" sx={{ minWidth: 140 }}>
                    <Select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value)}
                      sx={{
                        borderRadius: "10px",
                        "& .MuiOutlinedInput-notchedOutline": { borderColor: "#dbdee6" }
                      }}
                    >
                      <MenuItem value="public">
                        <div className="flex items-center gap-2">
                          <Public sx={{ fontSize: 18, color: "#2563eb" }} />
                          <span>Public</span>
                        </div>
                      </MenuItem>
                      <MenuItem value="private">
                        <div className="flex items-center gap-2">
                          <Lock sx={{ fontSize: 18, color: "#9ca3af" }} />
                          <span>Private</span>
                        </div>
                      </MenuItem>
                    </Select>
                  </FormControl>
                  <Tooltip
                    title={
                      <div className="p-2">
                        <div className="mb-2">
                          <div className="flex items-center gap-1 mb-1">
                            <Public sx={{ fontSize: 14, color: "#2563eb" }} />
                            <span className="font-bold text-xs">Public Course:</span>
                          </div>
                          <p className="text-xs">Visible to all learners in the browse catalog. Anyone can enroll and access the content.</p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 mb-1">
                            <Lock sx={{ fontSize: 14, color: "#9ca3af" }} />
                            <span className="font-bold text-xs">Private Course:</span>
                          </div>
                          <p className="text-xs">Hidden from public catalog. Only accessible to learners you specifically assign or invite.</p>
                        </div>
                      </div>
                    }
                    arrow
                    placement="top"
                  >
                    <IconButton size="small" sx={{ color: "#6b7280" }}>
                      <InfoOutlined sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                </div>

                {/* Buttons */}
                <div className="flex gap-2 items-center">
                  <Button variant="outlined" onClick={() => setStep(1)} disabled={savingDraft || publishing}
                    sx={{ borderRadius: "10px", textTransform: "none", px: 2.5, py: 1, borderColor: "#dbdee6", color: "#616e89", fontSize: "13px" }}>
                    ← Back
                  </Button>
                  <Button variant="outlined" onClick={() => handleSubmit(true)} disabled={savingDraft || publishing}
                    sx={{ borderRadius: "10px", textTransform: "none", px: 2.5, py: 1, borderColor: "#dbdee6", color: "#616e89", fontSize: "13px", minWidth: "120px" }}>
                    {savingDraft ? <><CircularProgress size={14} sx={{ mr: 0.5 }} /> Saving...</> : <><span style={{ marginRight: '4px' }}>💾</span> Save Draft</>}
                  </Button>
                  {needsApproval ? (
                    <Button variant="contained" disabled={!allComplete || savingDraft || publishing}
                      onClick={() => {
                        // Validate thumbnail before opening reviewer dialog
                        if (!form.thumbnailFile && !form.thumbnail_url) {
                          setSaveError("Course thumbnail is required. Please go back to Step 1 and upload a thumbnail.");
                          return;
                        }
                        if (onSelectCourseViewer) onSelectCourseViewer(buildPayload(false));
                      }}
                      sx={{ borderRadius: "10px", textTransform: "none", px: 3, py: 1, backgroundColor: "#2463eb", fontSize: "13px", fontWeight: 600, minWidth: "160px", "&:hover": { backgroundColor: "#1d4ed8" }, "&:disabled": { backgroundColor: "#e2e8f0 !important", color: "#94a3b8 !important" } }}>
                      {publishing ? <><CircularProgress size={14} sx={{ mr: 0.5, color: 'white' }} /> Submitting...</> : <><span style={{ marginRight: '4px' }}>�</span> Select Course Viewer</>}
                    </Button>
                  ) : (
                    <Button variant="contained" disabled={!allComplete || savingDraft || publishing} onClick={() => handleSubmit(false)}
                      sx={{ borderRadius: "10px", textTransform: "none", px: 3, py: 1, backgroundColor: visibility === "private" ? "#f59e0b" : "#16a34a", fontSize: "13px", fontWeight: 600, minWidth: "140px", "&:hover": { backgroundColor: visibility === "private" ? "#d97706" : "#15803d" }, "&:disabled": { backgroundColor: "#e2e8f0 !important", color: "#94a3b8 !important" } }}>
                      {publishing ? (
                        <><CircularProgress size={14} sx={{ mr: 0.5, color: 'white' }} /> Publishing...</>
                      ) : (
                        <><span style={{ marginRight: '4px' }}>{visibility === "private" ? "🔒" : "✅"}</span> {visibility === "private" ? "Publish as Private" : "Publish Course"}</>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── View Course Modal — shows EVERY field filled during creation ─────────────
function ViewCourseModal({ open, onClose, course }) {
  const [enrollments, setEnrollments] = useState([]);
  const [loadingEnroll, setLoadingEnroll] = useState(false);

  useEffect(() => {
    if (open && course?.id && !course.id.toString().startsWith("local_")) {
      setLoadingEnroll(true);
      instructorCoursesAPI.getCourseEnrollments(course.id)
        .then(res => { if (res?.status === "success") setEnrollments(res.data || []); })
        .catch(console.error).finally(() => setLoadingEnroll(false));
    } else { setEnrollments([]); }
  }, [open, course?.id]);

  if (!course) return null;

  const statusStyle = {
    Published: { bg: "bg-green-100",  text: "text-green-700",  dot: "bg-green-500",  border: "border-green-200"  },
    Pending:   { bg: "bg-orange-100", text: "text-orange-700", dot: "bg-orange-500", border: "border-orange-200" },
    Draft:     { bg: "bg-gray-100",   text: "text-gray-600",   dot: "bg-gray-400",   border: "border-gray-200"   },
  }[course.status] || { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-400", border: "border-gray-200" };

  const InfoCard = ({ label, value, icon }) => (
    <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#eef2f7]">
      <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-0.5 flex items-center gap-1">
        {icon}{label}
      </p>
      <p className="text-sm font-semibold text-[#111318]">{value || "—"}</p>
    </div>
  );

  const SectionHeader = ({ color, title }) => (
    <h3 className="text-sm font-bold text-[#111318] mb-3 flex items-center gap-2">
      <span className={`w-1 h-4 rounded-full ${color} inline-block`} />
      {title}
    </h3>
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md"
      PaperProps={{ sx: { borderRadius: "20px", overflow: "hidden", padding: 0 } }}
      BackdropProps={{ sx: { backdropFilter: "blur(6px)", backgroundColor: "rgba(0,0,0,0.4)" } }}>
      <DialogContent sx={{ padding: 0, maxHeight: "92vh", overflowY: "auto" }}>

        {/* Hero */}
        <div className="relative h-48 overflow-hidden">
          {course.image ? (
            <>
              <img src={resolveUrl(course.image)} alt={course.name} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <School className="text-white/30" sx={{ fontSize: 100 }} />
            </div>
          )}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
            <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow ${statusStyle.bg} ${statusStyle.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />{course.status}
            </span>
            <IconButton onClick={onClose} size="small" sx={{ backgroundColor: "rgba(255,255,255,0.9)", borderRadius: "8px" }}>
              <Close className="!text-[18px]" />
            </IconButton>
          </div>
          <div className="absolute bottom-4 left-5 right-5">
            <h2 className="text-xl font-bold text-white">{course.name}</h2>
            <p className="text-sm text-white/70 mt-0.5">{course.category}</p>
          </div>
        </div>

        <div className="p-6 space-y-5">

          {/* Stats row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Enrollments",  value: course.enrollments  ?? 0        },
              { label: "Completion",   value: `${course.completionRate ?? 0}%` },
              { label: "Rating",       value: course.rating?.toFixed?.(1) || "—" },
              { label: "Duration",     value: course.duration || "N/A"         },
            ].map(({ label, value }) => (
              <div key={label} className="bg-[#f8fafc] rounded-xl p-3 text-center border border-[#eef2f7]">
                <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide">{label}</p>
                <p className="font-bold text-[#111318] mt-0.5 text-sm">{value}</p>
              </div>
            ))}
          </div>

          {/* Course meta grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <InfoCard label="Category"      value={course.category}   />
            <InfoCard label="Difficulty"    value={course.difficulty || "—"} />
            <InfoCard label="Status"        value={course.status}     />
            <InfoCard label="Last Updated"  value={course.lastUpdated || "—"} />
            {course.submittedAt && <InfoCard label="Submitted"   value={course.submittedAt} />}
            <InfoCard label="Total Modules" value={course.modules?.length ? `${course.modules.length} module${course.modules.length > 1 ? "s" : ""}` : "No modules yet"} />
          </div>

          {/* Description */}
          <div className="bg-white rounded-xl border border-[#eef2f7] p-4">
            <SectionHeader color="bg-blue-500" title="Course Description" />
            <p className="text-sm text-[#616e89] leading-relaxed">{course.description || "No description provided."}</p>
          </div>

          {/* Why this course */}
          {course.reason && (
            <div className="bg-blue-50 rounded-xl border border-blue-100 p-4">
              <SectionHeader color="bg-blue-400" title="Why This Course Was Created" />
              <p className="text-sm text-[#374151] leading-relaxed">{course.reason}</p>
            </div>
          )}

          {/* Course outcome */}
          {course.outcome && (
            <div className="bg-green-50 rounded-xl border border-green-100 p-4">
              <SectionHeader color="bg-green-500" title="Course Outcome" />
              <p className="text-sm text-[#374151] leading-relaxed">{course.outcome}</p>
            </div>
          )}

          {/* Modules + Submodules — full detail */}
          {course.modules?.length > 0 && (
            <div>
              <SectionHeader color="bg-violet-400" title={`Modules (${course.modules.length})`} />
              <div className="space-y-3">
                {course.modules.map((mod, mIdx) => (
                  <div key={mIdx} className="rounded-2xl border border-[#e2e8f0] overflow-hidden">
                    {/* Module header */}
                    <div className="flex items-center gap-3 px-4 py-3 bg-[#f6f8fc] border-b border-[#e2e8f0]">
                      <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{mIdx + 1}</span>
                      <p className="text-sm font-bold text-[#111318] flex-1">{mod.title || `Module ${mIdx + 1}`}</p>
                      {mod.game && (
                        <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-violet-100 text-violet-600 font-semibold">
                          <SportsEsports className="!text-[11px]" />
                          {(typeof mod.game === 'string' ? mod.game : (mod.game.type || mod.game.title || '')).replace(/([A-Z])/g, " $1").trim()}
                        </span>
                      )}
                    </div>

                    {/* Sub-modules */}
                    {(mod.submodules || []).length > 0 && (
                      <div className="divide-y divide-[#f6f8fc]">
                        {(mod.submodules || []).map((sub, sIdx) => (
                          <div key={sIdx} className="px-4 py-3 bg-white">
                            <div className="flex items-start gap-2 mb-2">
                              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-100 rounded-md px-1.5 py-0.5 flex-shrink-0 whitespace-nowrap mt-0.5">
                                Sub {sIdx + 1}
                              </span>
                              <p className="text-sm font-semibold text-[#111318]">{sub.title || `Sub-module ${sIdx + 1}`}</p>
                            </div>
                            {/* Content tags */}
                            <div className="flex flex-wrap gap-2 ml-8">
                              {(sub.doc_file_name || sub.file_name) && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-[11px] font-medium border border-blue-100">
                                  <Description className="!text-[12px]" />
                                  {sub.doc_file_name || sub.file_name}
                                </span>
                              )}
                              {sub.video_file_name && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-violet-50 text-violet-700 rounded-lg text-[11px] font-medium border border-violet-100">
                                  <PlayCircle className="!text-[12px]" />
                                  {sub.video_file_name}
                                </span>
                              )}
                              {(sub.youtube_url || sub.url) && (
                                <span className="flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 rounded-lg text-[11px] font-medium border border-red-100 max-w-[200px] truncate">
                                  <YouTube className="!text-[12px] flex-shrink-0" />
                                  <span className="truncate">{sub.youtube_url || sub.url}</span>
                                </span>
                              )}
                              {!sub.doc_file_name && !sub.file_name && !sub.video_file_name && !sub.youtube_url && !sub.url && (
                                <span className="text-[11px] text-[#9ca3af] italic">No content uploaded yet</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Enrolled Learners */}
          <div>
            <h3 className="text-sm font-bold text-[#111318] mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-green-400 inline-block" />
              Enrolled Learners {(enrollments?.length || 0) > 0 && <span className="text-[#9ca3af] font-normal">({enrollments.length})</span>}
            </h3>
            {loadingEnroll ? (
              <div className="flex items-center gap-2 py-3"><CircularProgress size={14} /><span className="text-sm text-[#9ca3af]">Loading...</span></div>
            ) : !enrollments || enrollments.length === 0 ? (
              <div className="py-4 text-center bg-[#f8fafc] rounded-xl border border-[#eef2f7]">
                <p className="text-sm text-[#9ca3af]">No learners enrolled yet.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {(enrollments || []).map((e, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-[#f8fafc] rounded-xl border border-[#eef2f7]">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">
                        {(e.name || "?")[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#111318]">{e.name}</p>
                        {e.enrolledOn && <p className="text-xs text-[#9ca3af]">Enrolled {e.enrolledOn}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {e.progress > 0 && (
                        <span className="text-xs text-blue-600 font-medium">{e.progress}%</span>
                      )}
                      <span className="text-xs font-medium text-[#616e89] bg-[#eef2f7] px-2 py-0.5 rounded-lg capitalize">{e.role}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Course Card ──────────────────────────────────────────────────────────────
// Status pill styles for every state the backend can return. Keys must match
// the raw lifecycle status (lowercase) so we never lose information when the
// label changes ("Pending" vs "pending", "Generating" vs "generating").
const STATUS_STYLES = {
  published:         { label: "Published",         cls: "bg-green-100 text-green-700",   dot: "bg-green-500" },
  pending:           { label: "Pending",           cls: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  draft:             { label: "Draft",             cls: "bg-gray-100 text-gray-600",     dot: "bg-gray-400" },
  rejected:          { label: "Rejected",          cls: "bg-red-100 text-red-700",       dot: "bg-red-500" },
  approved:          { label: "Approved",          cls: "bg-sky-100 text-sky-700",       dot: "bg-sky-500" },
  generating:        { label: "Generating",        cls: "bg-indigo-100 text-indigo-700", dot: "bg-indigo-500 animate-pulse" },
  generation_failed: { label: "Generation Failed", cls: "bg-rose-100 text-rose-800",     dot: "bg-rose-500" },
};

const CourseCard = ({ course, onMenuClick, onView, onManage, onRetry, retrying, onRegenerateGames }) => {  // Detect non-AI courses where the per-module Gemini question generation
  // failed silently at create/update time. These modules carry
  // `game.generation_failed: true` and `game.questions: []` so we can
  // surface a regenerate affordance without depending on the course-level
  // status field.
  const failedGameModules = (course.modules || []).filter(
    m => m?.game && typeof m.game === "object" && m.game.generation_failed
  );
  const hasFailedGames = failedGameModules.length > 0;
  // `rawStatus` is the backend lifecycle value (e.g. "generating"); fall back
  // to the display label only for locally-created drafts that never round-trip
  // through the API.
  const rawStatus = (course.rawStatus || course.status || "").toLowerCase();
  const statusStyle = STATUS_STYLES[rawStatus] || {
    label: course.status,
    cls: "bg-gray-100 text-gray-600",
    dot: "bg-gray-400",
  };

  const isPublished        = rawStatus === "published";
  const isPending          = rawStatus === "pending";
  const isDraft            = rawStatus === "draft";
  const isRejected         = rawStatus === "rejected";
  const isApproved         = rawStatus === "approved";
  const isGenerating       = rawStatus === "generating";
  const isGenerationFailed = rawStatus === "generation_failed";

  return (
    <div className="bg-white rounded-2xl border border-[#dbdee6] overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col">
      <div className="relative h-44 overflow-hidden">
        {course.image ? (
          <>
            <img src={resolveUrl(course.image)} alt={course.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
          </>
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
            <School className="text-blue-300" sx={{ fontSize: 80 }} />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${statusStyle.cls}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />{statusStyle.label}
          </span>
        </div>
        <IconButton size="small" onClick={(e) => onMenuClick(e, course)}
          className="!absolute !top-3 !right-3 !bg-white/90 hover:!bg-white !shadow-sm"
          sx={{ borderRadius: "8px", border: "1px solid rgba(0,0,0,0.08)" }}>
          <MoreVert className="!text-[18px]" />
        </IconButton>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-600">{course.category}</span>
          {isPending && <span className="flex items-center gap-1 text-[10px] font-bold text-orange-500"><HourglassEmpty className="!text-[12px]" /> {course.reviewer_decision === 'reviewed' ? 'Pending Approval' : 'Pending Review'}</span>}
          {isGenerating && <span className="flex items-center gap-1 text-[10px] font-bold text-indigo-600"><Autorenew className="!text-[12px] animate-spin" /> Generating</span>}
          {isGenerationFailed && <span className="flex items-center gap-1 text-[10px] font-bold text-rose-600"><ErrorOutline className="!text-[12px]" /> Failed</span>}
        </div>
        <h3 className="font-bold text-[#111318] text-base line-clamp-2 group-hover:text-blue-600 transition-colors">{course.name}</h3>
        {isPublished && (
          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-[#f0f4ff]">
            <span className="flex items-center gap-1 text-xs text-[#616e89]"><Person className="!text-[13px]" /> {course.enrollments} enrolled</span>
          </div>
        )}
        {isPending && (
          <div className={`mt-3 px-3 py-2 rounded-xl border text-xs font-medium ${
            course.reviewer_decision === 'reviewed'
              ? 'bg-blue-50 border-blue-100 text-blue-700'
              : 'bg-orange-50 border-orange-100 text-orange-600'
          }`}>
            {course.reviewer_decision === 'reviewed'
              ? '✅ Review completed — awaiting super admin approval.'
              : '📋 Submitted for super admin approval.'}
          </div>
        )}
        {isPending && Array.isArray(course.reviewer_descriptions) && course.reviewer_descriptions.length > 0 && (
          <div className="mt-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2">
            <p className="text-[10px] font-bold text-indigo-700 mb-1.5">📝 Reviewer Notes</p>
            <div className="space-y-1.5">
              {course.reviewer_descriptions.map((d, i) => (
                <div key={i} className="bg-white rounded-lg p-2 border border-indigo-100">
                  <p className="text-xs text-[#374151] leading-snug">{d.text}</p>
                  <p className="text-[9px] text-[#9ca3af] mt-0.5">— {d.sent_by_name || 'Reviewer'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
        {isApproved && (
          <div className="mt-3 px-3 py-2 bg-sky-50 rounded-xl border border-sky-100 text-xs text-sky-700 font-medium">
            ✅ Approved by admin. Preparing to publish…
          </div>
        )}
        {isGenerating && (
          <div className="mt-3 px-3 py-2 bg-indigo-50 rounded-xl border border-indigo-100 text-xs text-indigo-700 font-medium">
            <div className="flex items-center gap-2 mb-1.5">
              <Autorenew className="!text-[14px] animate-spin" />
              <span className="font-bold">Course Generating…</span>
            </div>
            <LinearProgress sx={{ borderRadius: 999, height: 4, backgroundColor: "#e0e7ff", "& .MuiLinearProgress-bar": { backgroundColor: "#6366f1" } }} />
            <p className="mt-1.5 text-[10px] text-indigo-600">
              AI is generating modules and documents. This usually takes a few minutes.
            </p>
          </div>
        )}
        {isGenerationFailed && (
          <div className="mt-3 px-3 py-2 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-700 font-medium">
            <div className="font-bold mb-1 flex items-center gap-1.5">
              <ErrorOutline className="!text-[14px]" /> Generation failed
            </div>
            {course.generationError ? (
              <div className="line-clamp-3 font-normal">{course.generationError}</div>
            ) : (
              <div className="font-normal">Some modules couldn't be generated. Approval is still in place — you can retry without going back to admin.</div>
            )}
          </div>
        )}
        {isRejected && course.rejection_reason && (
          <div className="mt-3 px-3 py-2 bg-red-50 rounded-xl border border-red-200 text-xs text-red-700 font-medium">
            <div className="font-bold mb-1">❌ Rejected by Admin</div>
            <div className="line-clamp-2">{course.rejection_reason}</div>
          </div>
        )}
        {hasFailedGames && !isGenerating && !isGenerationFailed && (
          <div className="mt-3 px-3 py-2 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 font-medium">
            <div className="font-bold mb-1 flex items-center gap-1.5">
              <ErrorOutline className="!text-[14px]" />
              {failedGameModules.length} game{failedGameModules.length === 1 ? "" : "s"} need question regeneration
            </div>
            <p className="font-normal mb-2 text-amber-700">
              Gemini couldn't generate questions for {failedGameModules.length === 1 ? "this module" : "these modules"} when the course was saved. Learners would hit an empty quiz.
            </p>
            <Button
              size="small"
              variant="outlined"
              disabled={retrying}
              startIcon={retrying
                ? <Autorenew className="!text-[14px] animate-spin" />
                : <Autorenew className="!text-[14px]" />}
              onClick={() => onRegenerateGames && onRegenerateGames(course)}
              sx={{
                borderRadius: "8px", textTransform: "none", fontSize: "0.7rem",
                borderColor: "#d97706", color: "#92400e",
                "&:hover": { backgroundColor: "#fffbeb", borderColor: "#b45309" },
              }}
            >
              {retrying ? "Regenerating…" : "Regenerate questions"}
            </Button>
          </div>
        )}
        <div className="mt-4">
          {isPublished ? (
            <Button fullWidth variant="contained" size="small"
              startIcon={<Settings className="!text-[15px]" />}
              onClick={() => onManage(course.id)}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#2463eb", "&:hover": { backgroundColor: "#1d4ed8" } }}>
              Manage Course
            </Button>
          ) : isDraft ? (
            <Button fullWidth variant="contained" size="small"
              startIcon={<Edit className="!text-[15px]" />}
              onClick={() => onManage(course.id)}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#6366f1", "&:hover": { backgroundColor: "#4f46e5" } }}>
              Complete Course
            </Button>
          ) : isRejected ? (
            <Button fullWidth variant="contained" size="small"
              startIcon={<Edit className="!text-[15px]" />}
              onClick={() => onManage(course.id)}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#dc2626", "&:hover": { backgroundColor: "#b91c1c" } }}>
              Edit & Resubmit
            </Button>
          ) : isGenerating ? (
            <Button fullWidth variant="contained" size="small" disabled
              startIcon={<Autorenew className="!text-[15px] animate-spin" />}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#e0e7ff !important", color: "#4338ca !important", boxShadow: "none", cursor: "wait" }}>
              Course Generating…
            </Button>
          ) : isGenerationFailed ? (
            <Button fullWidth variant="contained" size="small"
              disabled={retrying}
              startIcon={retrying
                ? <Autorenew className="!text-[15px] animate-spin" />
                : <Autorenew className="!text-[15px]" />}
              onClick={() => onRetry && onRetry(course.id)}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#e11d48", "&:hover": { backgroundColor: "#be123c" } }}>
              {retrying ? "Restarting…" : "Retry Generation"}
            </Button>
          ) : isApproved ? (
            <Button fullWidth variant="contained" size="small" disabled
              startIcon={<HourglassEmpty className="!text-[15px]" />}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#f1f5f9 !important", color: "#94a3b8 !important", border: "1.5px dashed #cbd5e1", boxShadow: "none", cursor: "not-allowed" }}>
              Preparing to publish…
            </Button>
          ) : (
            <Button fullWidth variant="contained" size="small" disabled
              startIcon={<HourglassEmpty className="!text-[15px]" />}
              sx={{ borderRadius: "8px", textTransform: "none", fontSize: "0.75rem", backgroundColor: "#f1f5f9 !important", color: "#94a3b8 !important", border: "1.5px dashed #cbd5e1", boxShadow: "none", cursor: "not-allowed" }}>
              Awaiting Approval
            </Button>
          )}
        </div>
        {isPending && <p className="text-[10px] text-[#94a3b8] text-center mt-1.5">
          {course.reviewer_decision === 'reviewed'
            ? '🔒 Course management unlocks once admin approves'
            : '🔒 Course management unlocks once admin approves'}
        </p>}
        {isGenerating && <p className="text-[10px] text-[#94a3b8] text-center mt-1.5">🛠️ The course will appear in Browse Courses once it finishes.</p>}
        {isGenerationFailed && <p className="text-[10px] text-rose-500 text-center mt-1.5">🔁 Retry skips admin re-approval — you stay approved.</p>}
        {isRejected && <p className="text-[10px] text-red-500 text-center mt-1.5">⚠️ Fix issues and resubmit for approval</p>}
      </div>
    </div>
  );
};

// ─── Pending Row ──────────────────────────────────────────────────────────────
const PendingRow = ({ course }) => (
  <div className="flex items-center justify-between p-4 bg-orange-50/60 rounded-2xl border-2 border-orange-100 hover:border-orange-200 transition-all duration-200">
    <div className="flex items-center gap-4">
      <div className="w-11 h-11 rounded-xl bg-orange-100 flex items-center justify-center flex-shrink-0">
        <HourglassEmpty className="!text-[20px] text-orange-500" />
      </div>
      <div>
        <p className="font-semibold text-[#111318]">{course.name}</p>
        <p className="text-xs text-[#616e89] mt-0.5">{course.category}{course.submittedAt && ` · submitted ${course.submittedAt}`}</p>
      </div>
    </div>
    <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-600">Awaiting Approval</span>
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
export default function CoursesManagement() {
  const navigate = useNavigate();
  const [loading, setLoading]                 = useState(true);
  const [searchTerm, setSearchTerm]           = useState("");
  const [filterAnchor, setFilterAnchor]       = useState(null);
  const [menuAnchor, setMenuAnchor]           = useState(null);
  const [selectedCourse, setSelectedCourse]   = useState(null);
  const [selectedFilter, setSelectedFilter]   = useState("All");
  const [selectedStatus, setSelectedStatus]   = useState("All");
  const [backendCourses, setBackendCourses]   = useState([]);
  const [localCourses, setLocalCourses]       = useState(loadLocalCourses);
  const [stats, setStats]                     = useState({ total: 0, published: 0, pending: 0, draft: 0, totalEnrollments: 0 });

  // Modals
  const [openTypeModal, setOpenTypeModal]         = useState(false);
  const [openAuthoredModal, setOpenAuthoredModal] = useState(false);
  const [openAIModal, setOpenAIModal]             = useState(false);
  const [viewTarget, setViewTarget]               = useState(null);
  const [openViewModal, setOpenViewModal]         = useState(false);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState(null);
  const [completeDraftTarget, setCompleteDraftTarget] = useState(null); // draft to re-open
  const [availableGames, setAvailableGames] = useState([]);

  // Game Questions Manager
  const [questionManagerOpen, setQuestionManagerOpen] = useState(false);
  const [questionManagerData, setQuestionManagerData] = useState({ courseId: null, moduleIndex: null, moduleTitle: '' });

  // Categories management
  const [categories, setCategories] = useState([]);
  const [newCategoryDialog, setNewCategoryDialog] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  // Subcategories management
  const [newSubcategoryDialog, setNewSubcategoryDialog] = useState(false);
  const [newSubcategoryName, setNewSubcategoryName] = useState("");
  const [creatingSubcategory, setCreatingSubcategory] = useState(false);
  const [subcategoryError, setSubcategoryError] = useState("");
  const [selectedCategoryForSubcategory, setSelectedCategoryForSubcategory] = useState("");

  // Reviewer Selection Dialog State
  const [reviewerDialog, setReviewerDialog] = useState(false);
  const [reviewerSearch, setReviewerSearch] = useState("");
  const [reviewerSuggestions, setReviewerSuggestions] = useState([]);
  const [selectedReviewer, setSelectedReviewer] = useState(null);
  const [submittingReviewer, setSubmittingReviewer] = useState(false); // Loading state for reviewer submission
  const [loadingReviewers, setLoadingReviewers] = useState(false);
  const [pendingSubmitPayload, setPendingSubmitPayload] = useState(null);
  const [allReviewers, setAllReviewers] = useState([]); // Full employee list loaded once

  // ID of the course whose generation is currently being restarted by the
  // user. Used to disable the retry button and show a spinner.
  const [retryingCourseId, setRetryingCourseId] = useState(null);

  useEffect(() => { saveLocalCourses(localCourses); }, [localCourses]);
  useEffect(() => { fetchCourses(); fetchGames(); fetchCategories(); }, []);

  // Auto-refresh while any course is generating. Backs off geometrically
  // (12s → 24s → 48s → 90s cap) so a stuck "generating" status doesn't keep
  // hammering the API forever. Polling stops as soon as no card is in flight.
  useEffect(() => {
    const hasGenerating = backendCourses.some(c => c.rawStatus === "generating");
    if (!hasGenerating) return undefined;
    let cancelled = false;
    let attempt = 0;
    const tick = () => {
      if (cancelled) return;
      attempt += 1;
      fetchCourses(false);
      const next = Math.min(12000 * Math.pow(2, attempt - 1), 90000);
      timer = setTimeout(tick, next);
    };
    let timer = setTimeout(tick, 12000);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [backendCourses]);

  // Handle edit course from detail page
  const location = useLocation();
  useEffect(() => {
    if (location.state?.editCourseId && location.state?.editCourseData) {
      const courseData = location.state.editCourseData;
      setCompleteDraftTarget(courseData);
      setOpenAuthoredModal(true);
      // Clear the state so it doesn't reopen on every render
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  // Pull the latest course list from the backend. `showLoader` controls the
  // initial-load skeleton — background polls pass `false` so the UI doesn't
  // flicker every refresh.
  const fetchCourses = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      const response = await instructorCoursesAPI.getCourses();
      if (response?.status === "success") {
        const formatted = (response.data.courses || []).map(c => ({
          id: c.id, name: c.title, description: c.description || "No description available",
          image: resolveUrl(c.thumbnailUrl || c.thumbnail || ""),
          thumbnail_url: resolveUrl(c.thumbnailUrl || c.thumbnail || ""),
          category: c.category, difficulty: c.difficulty || "",
          status: c.status || (c.published ? "Published" : "Draft"),
          // rawStatus is the backend's lowercase lifecycle value
          // (published/pending/approved/generating/generation_failed/...).
          // It drives the new CourseCard rendering.
          rawStatus: (c.rawStatus || c.status || (c.published ? "published" : "draft")).toLowerCase(),
          isAIGenerated: c.isAIGenerated || false,
          generationError: c.generationError || null,
          generationStartedAt: c.generationStartedAt || null,
          approvedAt: c.approvedAt || null,
          reason: c.reason || "", outcome: c.outcome || "",
          rejection_reason: c.rejection_reason || c.rejectionReason || "",
          submittedAt: c.submittedAt || "", modules: c.modules || [],
          enrollments: c.totalEnrolled || 0, completionRate: c.avgProgress || 0,
          rating: c.avgScore || 0, duration: formatDuration(c.duration),
          lastUpdated: formatDate(c.updatedAt), co_owner_emails: (c.coOwners || []).map(co => co.user_email).filter(Boolean),
          reviewer_decision: c.reviewer_decision || null,
          reviewer_descriptions: c.reviewer_descriptions || [],
        }));
        setBackendCourses(formatted);
        if (response.data.stats) setStats({ total: formatted.length, ...response.data.stats });
      }
    } catch (err) { console.error("Error fetching courses:", err); setBackendCourses([]); }
    finally { if (showLoader) setLoading(false); }
  };

  // Instructor retry — restart generation for a course in `generation_failed`.
  // The backend leaves approval metadata intact, so the course never goes
  // back through admin.
  const handleRetryGeneration = async (courseId) => {
    if (!courseId || retryingCourseId) return;
    try {
      setRetryingCourseId(courseId);
      const res = await instructorAICourseAPI.retryGeneration(courseId);
      if (res?.status === "success") {
        // Optimistic local update so the card flips to "Generating" instantly,
        // even before the silent refetch finishes.
        setBackendCourses(prev => prev.map(c => (
          c.id === courseId
            ? { ...c, rawStatus: "generating", status: "Generating", generationError: null }
            : c
        )));
        await fetchCourses(false);
      } else {
        alert(res?.detail || res?.message || "Failed to restart generation");
      }
    } catch (err) {
      console.error("Retry generation failed:", err);
      alert(err?.response?.data?.detail || err?.message || "Failed to restart generation");
    } finally {
      setRetryingCourseId(null);
    }
  };

  // Re-run Gemini game-question generation for every module on a course where
  // it failed silently during create/update. We loop sequentially so we never
  // hammer Gemini with parallel requests we already know it's struggling with.
  const handleRegenerateFailedGames = async (course) => {
    if (!course?.id || retryingCourseId) return;
    const failedIdxs = (course.modules || [])
      .map((m, i) => (m?.game && typeof m.game === "object" && m.game.generation_failed ? i : -1))
      .filter(i => i >= 0);
    if (failedIdxs.length === 0) return;

    try {
      setRetryingCourseId(course.id);
      const failures = [];
      for (const idx of failedIdxs) {
        try {
          await gameQuestionsAPI.regenerateQuestions(course.id, idx);
        } catch (err) {
          const msg = err?.response?.data?.detail || err?.message || "unknown error";
          failures.push(`Module ${idx + 1}: ${msg}`);
        }
      }
      await fetchCourses(false);
      if (failures.length) {
        alert(`Some modules still failed to generate:\n\n${failures.join("\n")}`);
      }
    } finally {
      setRetryingCourseId(null);
    }
  };

  const fetchGames = async () => {
    try {
      const response = await instructorCoursesAPI.getAvailableGames();
      if (response?.status === "success") {
        setAvailableGames(response.data || []);
      }
    } catch (err) {
      console.error("Error fetching games:", err);
      setAvailableGames([]);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await categoriesAPI.getCategories();
      if (response?.status === "success") {
        setCategories(response.data.categories || []);
      }
    } catch (err) {
      console.error("Error fetching categories:", err);
      setCategories([]);
    }
  };

  // Convert string to Title Case
  const toTitleCase = (str) => {
    return str
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Handle category name change with validation
  const handleCategoryNameChange = (e) => {
    const input = e.target.value;
    const titleCased = toTitleCase(input);
    setNewCategoryName(titleCased);

    // Check for duplicates (case-insensitive)
    const isDuplicate = categories.some(
      cat => cat.name.toLowerCase() === titleCased.toLowerCase()
    );

    if (isDuplicate && titleCased.trim()) {
      setCategoryError("This category already exists");
    } else {
      setCategoryError("");
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim() || categoryError) return;

    try {
      setCreatingCategory(true);
      const response = await categoriesAPI.createCategory({
        name: newCategoryName.trim(),
        description: `${newCategoryName} courses`,
      });

      if (response?.status === "success") {
        await fetchCategories(); // Refresh categories list
        setNewCategoryDialog(false);
        setNewCategoryName("");
        setCategoryError("");
        // Set the newly created category as selected
        return response.data.name;
      }
    } catch (err) {
      console.error("Error creating category:", err);
      alert(err.response?.data?.detail || "Failed to create category");
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleCreateSubcategory = async () => {
    if (!newSubcategoryName.trim() || !selectedCategoryForSubcategory || subcategoryError) return;

    try {
      setCreatingSubcategory(true);

      // Find the parent category object
      const parentCategory = categories.find(cat => cat.name === selectedCategoryForSubcategory);
      if (!parentCategory) {
        alert("Parent category not found");
        return;
      }

      const response = await categoriesAPI.createCategory({
        name: newSubcategoryName.trim(),
        description: `${newSubcategoryName} courses under ${selectedCategoryForSubcategory}`,
        parent_id: parentCategory.id, // Link to parent category
      });

      if (response?.status === "success") {
        await fetchCategories(); // Refresh categories list
        setNewSubcategoryDialog(false);
        setNewSubcategoryName("");
        setSubcategoryError("");
        setSelectedCategoryForSubcategory("");
        return response.data.name;
      }
    } catch (err) {
      console.error("Error creating subcategory:", err);
      alert(err.response?.data?.detail || "Failed to create subcategory");
    } finally {
      setCreatingSubcategory(false);
    }
  };

  // ─── Reviewer Selection Functions ────────────────────────────────────────
  const calculateExperience = (createdAt) => {
    if (!createdAt) return "N/A";
    try {
      const created = new Date(createdAt);
      const now = new Date();
      const diffMs = now - created;
      const diffMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.44));
      const years = Math.floor(diffMonths / 12);
      const months = diffMonths % 12;

      if (years === 0) return `${months} month${months !== 1 ? 's' : ''}`;
      if (months === 0) return `${years} year${years !== 1 ? 's' : ''}`;
      return `${years} year${years !== 1 ? 's' : ''} ${months} month${months !== 1 ? 's' : ''}`;
    } catch (e) {
      return "N/A";
    }
  };

  // Load ALL employees once when dialog opens
  useEffect(() => {
    if (!reviewerDialog) return;
    if (allReviewers.length > 0) return; // already loaded
    const loadAll = async () => {
      setLoadingReviewers(true);
      try {
        const response = await instructorGroupsAPI.getAzureADUsers();
        // API returns { status, count, data: [...] }
        const rawList = response?.data || response?.users || [];
        if (response?.status === 'success' && Array.isArray(rawList)) {
          setAllReviewers(rawList.map(u => ({
            id: u.azure_id || u.id,
            name: u.name || '',
            email: u.email || '',
            department: u.department || 'N/A',
            position: u.position || u.jobTitle || 'N/A',
            experience: calculateExperience(u.created_at),
          })));
        }
      } catch (err) {
        console.error("Error loading reviewers:", err);
      } finally {
        setLoadingReviewers(false);
      }
    };
    loadAll();
  }, [reviewerDialog]);

  const searchReviewers = async (searchTerm) => {
    // Client-side filter — no extra API call needed
    if (!searchTerm || searchTerm.trim().length === 0) {
      setReviewerSuggestions(allReviewers);
      return;
    }
    const lower = searchTerm.toLowerCase();
    setReviewerSuggestions(
      allReviewers.filter(u =>
        u.name?.toLowerCase().includes(lower) ||
        u.email?.toLowerCase().includes(lower) ||
        u.department?.toLowerCase().includes(lower)
      )
    );
  };

  const handleReviewerSelect = (reviewer) => {
    setSelectedReviewer(reviewer);
    setReviewerSearch(reviewer.name || reviewer.email);
    setReviewerSuggestions([]);
  };

  const handleReviewerSubmit = async () => {
    if (!selectedReviewer) {
      alert("Please select a reviewer");
      return;
    }

    try {
      setSubmittingReviewer(true);

      // Close reviewer dialog and proceed with submission
      setReviewerDialog(false);

      // Call the actual submit function with the pending payload
      if (pendingSubmitPayload) {
        await handleSubmitForApproval(pendingSubmitPayload);
      }
    } catch (error) {
      console.error("Error submitting with reviewer:", error);
      alert("Failed to submit course. Please try again.");
    } finally {
      setSubmittingReviewer(false);
    }
  };

  const formatDuration = (m) => { if (!m) return "N/A"; const h = Math.floor(m/60); return h>0?`${h} hours`:`${m} minutes`; };
  const formatDate = (date) => { if (!date) return "N/A"; const d=Math.floor((new Date()-new Date(date))/86400000); if(d===0)return"Today"; if(d===1)return"1 day ago"; if(d<7)return`${d} days ago`; if(d<30)return`${Math.floor(d/7)} week${Math.floor(d/7)>1?"s":""} ago`; return`${Math.floor(d/30)} month${Math.floor(d/30)>1?"s":""} ago`; };

  const allCourses     = [...backendCourses, ...localCourses];
  const pendingCourses = allCourses.filter(c => c.status?.toLowerCase() === "pending");
  const publishedCount = allCourses.filter(c => c.status?.toLowerCase() === "published").length;
  const draftCourses   = allCourses.filter(c => c.status?.toLowerCase() === "draft");
  const rejectedCourses = allCourses.filter(c => c.status?.toLowerCase() === "rejected");
  const computedStats  = { total: allCourses.length, published: publishedCount, draft: draftCourses.length, pending: pendingCourses.length, rejected: rejectedCourses.length, totalEnrollments: stats.totalEnrollments };

  // Build the modules array for the API — works for both create and update
  const buildModulesPayload = (modules) =>
    (modules || []).map(m => ({
      title: m.title || "",
      game:  m.game  || "",
      submodules: (m.submodules || []).map(s => {
        // Prefer the fully-resolved URLs (set by handleSubmit after upload)
        const docUrl   = s.doc_url   || s.url || s.youtubeUrl || s.youtube_url || "";
        const videoUrl = s.video_url || "";
        const youtubeUrl = s.youtube_url || s.youtubeUrl || "";
        const primaryUrl = youtubeUrl || docUrl || videoUrl || s.url || "";

        // Collect ALL document file names - combine saved names + newly uploaded file names
        const allDocNames = [
          ...(s._savedDocNames || []),  // Previously saved docs from DB
          ...(s.docFiles || []).map(f => f.name),  // Newly uploaded docs (File objects)
        ].filter(Boolean);  // Remove empty values

        return {
          title:           s.title           || "",
          type:            s.type            || (youtubeUrl ? "youtube" : videoUrl ? "video" : docUrl ? "doc" : "doc"),
          url:             primaryUrl,
          youtube_url:     youtubeUrl,
          doc_file_names:  allDocNames,  // ✅ Send all doc names (saved + new)
          doc_file_name:   s.doc_file_name   || s._savedDocName  || s.docFile?.name  || (allDocNames[0] || ""),
          video_file_name: s.video_file_name || s._savedVideoName || s.videoFile?.name || "",
          video_url:       videoUrl,
          doc_url:         docUrl,
          file_name:       s.file_name || s.doc_file_name || s.video_file_name || "",
          content:         s.content || "",
        };
      }),
    }));

  const handleSaveDraft = async (form) => {
    const courseId = completeDraftTarget?.id;
    const isLocalDraft = courseId && courseId.toString().startsWith("local_");

    // For local drafts, check if a course with the same title already exists
    let existingCourse = null;
    if (isLocalDraft) {
      existingCourse = backendCourses.find(c =>
        c.name === form.title &&
        c.status?.toLowerCase() === "draft"
      );
    }

    const isUpdate = (courseId && !isLocalDraft) || existingCourse;
    const updateId = existingCourse ? existingCourse.id : courseId;

    const payload = {
      title:        form.title,
      description:  form.description,
      category:     form.category,
      subcategory:  form.subcategory || "",
      reason:       form.reason,
      difficulty:   form.difficulty || "",
      outcome:      form.outcome || "",
      content_type: form.contentType || "material",
      status:       "draft",
      visibility:   "draft",  // Prevents auto-generation of questions for drafts
      auto_approved: false,
      module_count: form.moduleCount || 0,
      modules:      buildModulesPayload(form.modules),
      co_owner_emails: (form.coOwnerEmails || ['']).filter(email => email.trim()),  // Filter out empty emails
    };
    try {
      if (isUpdate) {
        await instructorCoursesAPI.updateCourse(updateId, payload);
      } else {
        const resp = await instructorCoursesAPI.createCourse(payload);
        // Capture the new course id so a second "Save Draft" click updates
        // instead of creating a duplicate.
        const newId = resp?.data?.id || resp?.id;
        if (newId) {
          setCompleteDraftTarget(prev => ({ ...(prev || {}), id: newId }));
        }
      }

      // Remove local draft after successful save
      if (isLocalDraft) {
        setLocalCourses(prev => prev.filter(c => c.id !== courseId));
      }

      await fetchCourses();
    } catch (err) {
      console.error("Save draft error:", err);
      if (!isUpdate) {
        const id = `local_${Date.now()}`;
        setLocalCourses(prev => [{ id, name: form.title, description: form.description, reason: form.reason, category: form.category, difficulty: form.difficulty || "", status: "Draft", modules: form.modules || [], image: "", enrollments:0, completionRate:0, rating:0, duration:"N/A" }, ...prev]);
      }
    }
  };

  const handleSubmitForApproval = async (form) => {
    const submittedAt = new Date().toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });

    const courseId = completeDraftTarget?.id;
    const isUpdate = courseId && !courseId.toString().startsWith("local_");

    // Use status and published from buildPayload (already calculated based on courseCount)
    const payload = {
      title:        form.title,
      description:  form.description,
      category:     form.category,
      subcategory:  form.subcategory || "",
      reason:       form.reason,
      difficulty:   form.difficulty || "",
      outcome:      form.outcome || "",
      status:       form.status,        // from buildPayload
      published:    form.published,     // from buildPayload
      visibility:   form.visibility,    // from buildPayload
      module_count: form.moduleCount || 0,
      modules:      buildModulesPayload(form.modules),
      co_owner_emails: (form.coOwnerEmails || ['']).filter(email => email.trim()),  // Filter out empty emails
    };

    try {
      let response;
      if (isUpdate) {
        response = await instructorCoursesAPI.updateCourse(courseId, { ...payload });
      } else {
        response = await instructorCoursesAPI.createCourse(payload);
        const newId = response?.data?.id || response?.id;
        if (newId) {
          setCompleteDraftTarget(prev => ({ ...(prev || {}), id: newId }));
        }
      }
      await fetchCourses();

      // Show success message based on backend response
      const backendMessage = response?.data?.message || response?.message;
      const isAutoPublished = backendMessage?.includes("published automatically") || backendMessage?.includes("auto-approved");
      const isPendingApproval = backendMessage?.includes("submitted for admin approval") || form.status === "pending";

      if (isAutoPublished) {
        alert('✅ Course published successfully! Your course is now live.');
      } else if (isPendingApproval) {
        alert(`✅ Course submitted to ${selectedReviewer?.name || 'admin'} for approval! You will be notified once it is reviewed.`);
      } else if (isUpdate) {
        alert('✅ Course updated successfully!');
      } else {
        alert('✅ Course created successfully!');
      }

      // Reset reviewer selection
      setSelectedReviewer(null);
      setPendingSubmitPayload(null);

      // Close the AuthoredCourseModal now that submission is complete
      setOpenAuthoredModal(false);
    } catch (err) {
      console.error("Submit error:", err);
      const errorMsg = err?.response?.data?.detail || err?.message || "Failed to submit course";
      alert(`❌ Error: ${errorMsg}`);

      if (!isUpdate) {
        const id = `local_${Date.now()}`;
        const isPublished = form.status === "published";
        setLocalCourses(prev => [{ id, name: form.title, description: form.description, reason: form.reason, category: form.category, difficulty: form.difficulty || "", status: isPublished ? "Published" : "Pending", submittedAt: isPublished ? undefined : submittedAt, modules: form.modules || [], image: "", enrollments:0, completionRate:0, rating:0, duration:"N/A" }, ...prev]);
      }
    } finally {
      setCompleteDraftTarget(null);
    }
  };

  const handleSubmitAICourse = async (form) => {
    const submittedAt = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    try {
      // Build modules in backend-compatible format from AI-generated content
      const modulesForBackend = (form.ai_generated_content || form.modules || []).map(m => ({
        title: m.title || "",
        submodules: (m.submodules || []).map(s =>
          typeof s === "string"
            ? { title: s, type: "ai_generated_documents", content: "" }
            : {
                title: s.title || "",
                type: s.type || "ai_generated_documents",
                content: s.content || "",
                generated_files: s.generated_files || []
              }
        ),
      }));

      const response = await instructorCoursesAPI.createCourse({
        title:           form.title,
        description:     form.description,
        category:        form.category,
        reason:          form.reason,
        difficulty:      form.difficulty,
        outcome:         form.outcome,
        content_type:    form.contentType || "mixed",
        targetAudience:  form.targetAudience || "",
        prerequisites:   form.prerequisites || "",
        topics:          form.topics,
        duration:        form.duration || "",
        status:          "pending",
        isAIGenerated:   true,
        module_count:    modulesForBackend.length,
        modules:         modulesForBackend,
        ai_generated_content: form.ai_generated_content || null,
        output_formats:  form.outputFormats || ["pdf"], // Format selection
        co_owner_emails: form.coOwnerEmails || [], // Co-owner emails
        reference_files: form.referenceFiles?.map(f => f.url) || [],
        reference_links: form.referenceLinks || [],
      });

      await fetchCourses();
      setOpenAIModal(false);
    } catch (error) {
      console.error("Error submitting AI course:", error);
      const id = `local_${Date.now()}`;
      setLocalCourses(prev => [{
        id, name: form.title, description: form.description, reason: form.reason,
        category: form.category, status: "Pending", submittedAt,
        difficulty: form.difficulty, outcome: form.outcome,
        isAIGenerated: true,
        modules: form.modules || [],
        ai_generated_content: form.ai_generated_content || null,
        image: "",
        enrollments: 0, completionRate: 0, rating: 0, duration: form.duration || "N/A",
      }, ...prev]);
      setOpenAIModal(false);
    }
  };

  const handleDeleteCourse = (id) => {
    const course = allCourses.find(c => c.id === id);
    setDeleteConfirmTarget(course || { id, name: "this course" });
    handleMenuClose();
  };

  const confirmDelete = async () => {
    const id = deleteConfirmTarget?.id;
    setDeleteConfirmTarget(null);
    if (!id) return;
    if (!id.toString().startsWith("local_")) {
      try { await instructorCoursesAPI.deleteCourse(id); await fetchCourses(); }
      catch (err) { console.error("Delete error:", err); }
    } else { setLocalCourses(prev => prev.filter(c => c.id !== id)); }
  };

  const handleViewCourse = (course) => { setViewTarget(course); setOpenViewModal(true); };
  const handleMenuClick  = (e, course) => { setMenuAnchor(e.currentTarget); setSelectedCourse(course); };
  const handleMenuClose  = () => { setMenuAnchor(null); setSelectedCourse(null); };

  const courseCategories = ["All", ...categories.map(cat => cat.name)];
  const statuses         = ["All", "Published", "Draft", "Pending", "Rejected"];
  const filteredCourses  = allCourses.filter(course => {
    const matchSearch   = course.name.toLowerCase().includes(searchTerm.toLowerCase()) || (course.description||"").toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategory = selectedFilter === "All" || course.category === selectedFilter;
    const matchStatus   = selectedStatus === "All" || course.status?.toLowerCase() === selectedStatus.toLowerCase();
    return matchSearch && matchCategory && matchStatus;
  });

  if (loading) return (<main className="flex-1 overflow-y-auto flex flex-col bg-gradient-to-br from-[#f6f6f8] to-[#eef2f7] min-h-screen"><PageHeader title="My Content" subtitle="Teaching" /><InstructorSkeleton /></main>);

  return (
    <main className="flex-1 overflow-y-auto flex flex-col bg-gradient-to-br from-[#f6f6f8] to-[#eef2f7] min-h-screen">
      <PageHeader title="My Content" subtitle="Teaching" />

      <div className="p-8 space-y-8">

        {/* Stats */}
        <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label:"Total Courses",     value:computedStats.total,            color:"#2463eb", bg:"#eff6ff", Icon:TrendingUp    },
            { label:"Published",         value:computedStats.published,        color:"#16a34a", bg:"#f0fdf4", Icon:CheckCircle   },
            { label:"Pending Approval",  value:computedStats.pending,          color:"#ea580c", bg:"#fff7ed", Icon:HourglassEmpty },
            { label:"Rejected",          value:computedStats.rejected,         color:"#dc2626", bg:"#fef2f2", Icon:Cancel        },
            { label:"Total Enrollments", value:computedStats.totalEnrollments, color:"#9333ea", bg:"#faf5ff", Icon:Person        },
          ].map(({ label, value, color, bg, Icon }) => (
            <div key={label} className="bg-white p-5 rounded-2xl border border-[#dbdee6] shadow-sm group hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 cursor-default">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-[#616e89]">{label}</p><p className="text-2xl font-bold mt-1" style={{ color }}>{typeof value==="number"?value.toLocaleString():value}</p></div>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center transition-all group-hover:scale-110" style={{ backgroundColor: bg }}>
                  <Icon className="!text-[24px]" style={{ color }} />
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Search + Filters */}
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
          <div className="flex-1">
            <TextField fullWidth placeholder="Search courses..." variant="outlined" size="small"
              value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search className="text-[#616e89]" /></InputAdornment>, className: "!bg-white !rounded-xl" }}
              sx={{ "& fieldset": { borderColor: "#dbdee6" } }} />
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <div className="flex gap-1 flex-wrap">
              {statuses.map(s => (
                <Chip key={s} label={s} onClick={() => setSelectedStatus(s)}
                  sx={{ borderRadius:"8px", fontWeight:selectedStatus===s?"bold":"medium", backgroundColor:selectedStatus===s?"#2463eb":"#f6f6f8", color:selectedStatus===s?"white":"#616e89" }} />
              ))}
            </div>
            <Button variant="contained" startIcon={<Add />} onClick={() => setOpenTypeModal(true)}
              sx={{ backgroundColor:"#2463eb", borderRadius:"10px", textTransform:"none", fontWeight:600, px:3, whiteSpace:"nowrap", "&:hover":{ backgroundColor:"#1d4ed8" } }}>
              Create Course
            </Button>
          </div>
        </div>

        {/* Menus */}
        <Menu anchorEl={filterAnchor} open={Boolean(filterAnchor)} onClose={() => setFilterAnchor(null)}
          PaperProps={{ sx: { borderRadius:"12px", mt:1, boxShadow:"0 10px 40px rgba(0,0,0,0.1)", maxHeight:320 } }}>
          {courseCategories.map(cat => (
            <MenuItem key={cat} selected={selectedFilter===cat} onClick={() => { setSelectedFilter(cat); setFilterAnchor(null); }} sx={{ borderRadius:"8px", mx:1, my:0.5 }}>{cat}</MenuItem>
          ))}
        </Menu>
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={handleMenuClose}
          PaperProps={{ sx: { borderRadius:"12px", boxShadow:"0 10px 40px rgba(0,0,0,0.1)", minWidth:160 } }}>
          <MenuItem onClick={() => { handleViewCourse(selectedCourse); handleMenuClose(); }} sx={{ borderRadius:"8px", mx:1, my:0.5, color:"#374151" }}>
            <Visibility className="!text-[18px] mr-2 text-[#616e89]" /> View Course
          </MenuItem>
          <MenuItem onClick={() => handleDeleteCourse(selectedCourse?.id)} sx={{ borderRadius:"8px", mx:1, my:0.5, color:"#ef4444" }}>
            <Delete className="!text-[18px] mr-2" /> Delete
          </MenuItem>
        </Menu>

        {/* Courses grid */}
        {filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map(course => (
              <CourseCard
                key={course.id}
                course={course}
                onMenuClick={handleMenuClick}
                onView={handleViewCourse}
                onRetry={handleRetryGeneration}
                onRegenerateGames={handleRegenerateFailedGames}
                retrying={retryingCourseId === course.id}
                onManage={async (id) => {
                  const targetCourse = allCourses.find(c => c.id === id);
                  if (!targetCourse) return;

                  // Local (unsaved) courses only live in browser state — the backend
                  // can't resolve their ids. Always open them in the modal.
                  const isLocal = id?.toString().startsWith('local_');
                  const courseStatus = targetCourse.status?.toLowerCase();

                  if (isLocal || courseStatus === 'draft' || courseStatus === 'rejected') {
                    setCompleteDraftTarget(targetCourse);
                    setOpenAuthoredModal(true);
                  } else if (courseStatus === 'published' || courseStatus === 'pending') {
                    // For published/pending courses, fetch full details before editing
                    try {
                      const response = await instructorCoursesAPI.getCourseDetails(id);
                      if (response?.status === "success" && response?.data?.course) {
                        const fullCourse = response.data.course;
                        // Convert to the format expected by the modal
                        const formattedCourse = {
                          id: fullCourse.id || fullCourse._id,
                          name: fullCourse.title,
                          description: fullCourse.description || "",
                          category: fullCourse.category,
                          difficulty: fullCourse.difficulty || "",
                          status: fullCourse.status || (fullCourse.published ? "Published" : "Draft"),
                          reason: fullCourse.reason || "",
                          outcome: fullCourse.outcome || "",
                          modules: fullCourse.modules || fullCourse.Modules || [],
                          thumbnail_url: resolveUrl(fullCourse.thumbnailUrl || fullCourse.thumbnail || ""),
                          co_owner_emails: (fullCourse.coOwners || []).map(co => co.user_email).filter(Boolean),
                        };
                        setCompleteDraftTarget(formattedCourse);
                        setOpenAuthoredModal(true);
                      }
                    } catch (err) {
                      console.error('Failed to fetch course details:', err);
                      alert('Failed to load course details for editing');
                    }
                  } else {
                    navigate(`/user/instructor/content/${id}`);
                  }
                }}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#dbdee6] p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-[#f6f6f8] flex items-center justify-center mx-auto mb-4">
              <Search className="!text-[32px] text-[#dbdee6]" />
            </div>
            <p className="text-[#616e89] font-medium">No courses found</p>
            <p className="text-sm text-[#9ca3af] mt-1">{selectedStatus !== "All" || searchTerm ? "Try adjusting your search or filters" : "Click 'Create Course' to get started"}</p>
          </div>
        )}
      </div>

      {/* Modals */}
      <CourseTypeModal open={openTypeModal} onClose={() => setOpenTypeModal(false)}
        onSelectAuthored={() => setOpenAuthoredModal(true)}
        onSelectAI={() => setOpenAIModal(true)}
      />
      <AuthoredCourseModal
        open={openAuthoredModal}
        onClose={() => {
          setOpenAuthoredModal(false);
          setCompleteDraftTarget(null);
        }}
        onSaveDraft={handleSaveDraft}
        onSubmit={handleSubmitForApproval}
        onSelectCourseViewer={(payload) => {
          setPendingSubmitPayload(payload);
          setReviewerDialog(true);
        }}
        courseCount={backendCourses.length}
        initialData={completeDraftTarget}
        availableGames={availableGames}
        categories={categories}
        onAddCategory={() => setNewCategoryDialog(true)}
        onAddSubcategory={(categoryName) => {
          // Subcategory field only shows when category is selected, so safe to proceed
          if (categoryName) {
            setSelectedCategoryForSubcategory(categoryName);
          }
          setNewSubcategoryDialog(true);
        }}
        onOpenQuestionManager={(data) => {
          setQuestionManagerData(data);
          setQuestionManagerOpen(true);
        }}
      />
      <AICourseStepper
        open={openAIModal}
        onClose={() => setOpenAIModal(false)}
        onSubmit={handleSubmitAICourse}
        categories={categories}
        onAddCategory={() => setNewCategoryDialog(true)}
        onAddSubcategory={(categoryName) => {
          // Category is passed from the form when "+ Add New Subcategory" is clicked
          if (categoryName) {
            setSelectedCategoryForSubcategory(categoryName);
          }
          setNewSubcategoryDialog(true);
        }}
      />
      <ViewCourseModal     open={openViewModal} onClose={() => { setOpenViewModal(false); setViewTarget(null); }} course={viewTarget} />

      {/* ── Delete Confirmation Dialog ────────────────────────────────── */}
      <Dialog open={Boolean(deleteConfirmTarget)} onClose={() => setDeleteConfirmTarget(null)}
        PaperProps={{ sx: { borderRadius:"20px", padding:0, maxWidth:420 } }}
        BackdropProps={{ sx: { backdropFilter:"blur(6px)", backgroundColor:"rgba(0,0,0,0.35)" } }}>
        <DialogContent sx={{ padding: 0 }}>
          <div className="p-7">
            <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mx-auto mb-5">
              <Delete className="!text-[28px] text-red-500" />
            </div>
            <h2 className="text-lg font-bold text-[#111318] text-center mb-2">Delete Course?</h2>
            <p className="text-sm text-[#616e89] text-center leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[#111318]">"{deleteConfirmTarget?.name}"</span>?
              <br />This action <span className="text-red-500 font-medium">cannot be undone</span>.
            </p>
            <div className="flex gap-3 mt-6">
              <Button fullWidth variant="outlined" onClick={() => setDeleteConfirmTarget(null)}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, borderColor:"#dbdee6", color:"#616e89" }}>Cancel</Button>
              <Button fullWidth variant="contained" onClick={confirmDelete}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, backgroundColor:"#ef4444", "&:hover":{ backgroundColor:"#dc2626" } }}>Yes, Delete</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Game Questions Manager ────────────────────────────────────── */}
      <GameQuestionsManager
        open={questionManagerOpen}
        onClose={() => setQuestionManagerOpen(false)}
        courseId={questionManagerData.courseId}
        moduleIndex={questionManagerData.moduleIndex}
        moduleTitle={questionManagerData.moduleTitle}
        onFinalize={() => {
          // Optionally refresh course data after finalization
          fetchCourses();
        }}
      />

      {/* ── New Category Dialog ────────────────────────────────────── */}
      <Dialog
        open={newCategoryDialog}
        onClose={() => {
          if (!creatingCategory) {
            setNewCategoryDialog(false);
            setNewCategoryName("");
            setCategoryError("");
          }
        }}
        PaperProps={{ sx: { borderRadius:"20px", padding:0, maxWidth:450 } }}
        BackdropProps={{ sx: { backdropFilter:"blur(6px)", backgroundColor:"rgba(0,0,0,0.35)" } }}>
        <DialogContent sx={{ padding: 0 }}>
          <div className="p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md">
                <Add className="text-white !text-[20px]" />
              </div>
              <h3 className="text-lg font-bold text-[#111318]">Create New Category</h3>
            </div>
            <p className="text-sm text-[#616e89] mb-5">
              Add a new course category to organize your courses better.
            </p>
            <FormField label="Category Name" required error={categoryError}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="e.g. Mobile Development"
                value={newCategoryName}
                onChange={handleCategoryNameChange}
                disabled={creatingCategory}
                error={!!categoryError}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && newCategoryName.trim() && !categoryError) {
                    handleCreateCategory();
                  }
                }}
                InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                sx={{ "& fieldset": { borderColor: categoryError ? "#ef4444" : "#dbdee6" } }}
              />
            </FormField>
            <div className="flex gap-3 mt-6">
              <Button
                fullWidth
                variant="outlined"
                onClick={() => {
                  setNewCategoryDialog(false);
                  setNewCategoryName("");
                  setCategoryError("");
                }}
                disabled={creatingCategory}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, borderColor:"#dbdee6", color:"#616e89" }}>
                Cancel
              </Button>
              <Button
                fullWidth
                variant="contained"
                onClick={handleCreateCategory}
                disabled={!newCategoryName.trim() || creatingCategory || !!categoryError}
                startIcon={creatingCategory ? <CircularProgress size={16} color="inherit" /> : <Add />}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, backgroundColor:"#2463eb", "&:hover":{ backgroundColor:"#1d4ed8" } }}>
                {creatingCategory ? "Creating..." : "Create Category"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── New Subcategory Dialog ────────────────────────────────────── */}
      <Dialog
        open={newSubcategoryDialog}
        onClose={() => {
          if (!creatingSubcategory) {
            setNewSubcategoryDialog(false);
            setNewSubcategoryName("");
            setSubcategoryError("");
            setSelectedCategoryForSubcategory("");
          }
        }}
        PaperProps={{ sx: { borderRadius:"20px", padding:0, maxWidth:450 } }}
        BackdropProps={{ sx: { backdropFilter:"blur(6px)", backgroundColor:"rgba(0,0,0,0.35)" } }}>
        <DialogContent sx={{ padding: 0 }}>
          <div className="p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-md">
                <Add className="text-white !text-[20px]" />
              </div>
              <h3 className="text-lg font-bold text-[#111318]">Create New Subcategory</h3>
            </div>
            <p className="text-sm text-[#616e89] mb-5">
              Add a new subcategory to organize courses within a specific topic area.
            </p>

            <FormField label="Parent Category" required>
              <FormControl fullWidth size="small">
                <Select
                  value={selectedCategoryForSubcategory}
                  displayEmpty
                  onChange={(e) => setSelectedCategoryForSubcategory(e.target.value)}
                  disabled={creatingSubcategory}
                  sx={{ borderRadius:"12px", backgroundColor:"#f8fafc" }}>
                  <MenuItem value="" disabled>Select parent category...</MenuItem>
                  {categories.map(cat => (
                    <MenuItem key={cat.id || cat.name} value={cat.name}>{cat.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </FormField>

            <FormField label="Subcategory Name" required error={subcategoryError}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="e.g. React Development"
                value={newSubcategoryName}
                onChange={(e) => {
                  setNewSubcategoryName(e.target.value);
                  setSubcategoryError("");
                }}
                disabled={creatingSubcategory}
                error={!!subcategoryError}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && newSubcategoryName.trim() && selectedCategoryForSubcategory && !subcategoryError) {
                    handleCreateSubcategory();
                  }
                }}
                InputProps={{ className: "!rounded-xl !bg-[#f8fafc]" }}
                sx={{ "& fieldset": { borderColor: subcategoryError ? "#ef4444" : "#dbdee6" } }}
              />
            </FormField>
            <div className="flex gap-3 mt-6">
              <Button
                fullWidth
                variant="outlined"
                onClick={() => {
                  setNewSubcategoryDialog(false);
                  setNewSubcategoryName("");
                  setSubcategoryError("");
                  setSelectedCategoryForSubcategory("");
                }}
                disabled={creatingSubcategory}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, borderColor:"#dbdee6", color:"#616e89" }}>
                Cancel
              </Button>
              <Button
                fullWidth
                variant="contained"
                onClick={handleCreateSubcategory}
                disabled={!newSubcategoryName.trim() || !selectedCategoryForSubcategory || creatingSubcategory || !!subcategoryError}
                startIcon={creatingSubcategory ? <CircularProgress size={16} color="inherit" /> : <Add />}
                sx={{ borderRadius:"12px", textTransform:"none", py:1.5, backgroundColor:"#7c3aed", "&:hover":{ backgroundColor:"#6d28d9" } }}>
                {creatingSubcategory ? "Creating..." : "Create Subcategory"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Select Course Viewer Dialog (employee list style) ────────────── */}
      <Dialog
        open={reviewerDialog}
        onClose={() => {
          if (!submittingReviewer) {
            setReviewerDialog(false);
            setReviewerSearch("");
            setReviewerSuggestions([]);
            setSelectedReviewer(null);
            setPendingSubmitPayload(null);
          }
        }}
        fullWidth
        maxWidth="md"
        PaperProps={{ sx: { borderRadius: "20px", overflow: "hidden" } }}
        BackdropProps={{ sx: { backdropFilter: "blur(6px)", backgroundColor: "rgba(0,0,0,0.3)" } }}>
        <DialogContent sx={{ padding: 0 }}>
          {/* Header */}
          <div className="px-8 pt-6 pb-5 border-b border-[#eef2f7] flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#111318]">Select Course Viewer</h2>
              <p className="text-sm text-[#616e89] mt-0.5">Select an employee to review and approve this course</p>
            </div>
            <IconButton
              onClick={() => {
                setReviewerDialog(false);
                setReviewerSearch("");
                setReviewerSuggestions([]);
                setSelectedReviewer(null);
                setPendingSubmitPayload(null);
              }}
              size="small"
              sx={{ border: "1px solid #dbdee6", borderRadius: "8px" }}>
              <Close className="!text-[18px]" />
            </IconButton>
          </div>

          <div className="px-8 py-6 space-y-4">
            {/* Search */}
            <TextField
              fullWidth
              placeholder="Search by name, email, or department..."
              size="small"
              value={reviewerSearch}
              onChange={(e) => {
                setReviewerSearch(e.target.value);
                searchReviewers(e.target.value);
              }}
              InputProps={{
                startAdornment: <InputAdornment position="start"><Search className="text-[#616e89]" /></InputAdornment>,
                className: "!rounded-xl !bg-[#f6f6f8]",
              }}
              sx={{ "& fieldset": { border: "none" } }}
            />

            {/* Employee list */}
            <div className="max-h-[400px] overflow-y-auto pr-1">
              {loadingReviewers ? (
                <div className="flex items-center justify-center py-16">
                  <div className="text-center">
                    <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="text-sm text-[#616e89]">Loading employees...</p>
                  </div>
                </div>
              ) : (() => {
                // Show allReviewers if no search, else filtered suggestions
                const listToShow = reviewerSearch.trim().length > 0
                  ? reviewerSuggestions
                  : allReviewers;
                if (listToShow.length === 0) {
                  return (
                    <div className="text-center py-16">
                      <PersonOutline className="!text-[56px] text-[#dbdee6] mb-3" />
                      <p className="text-[#9ca3af] font-medium">No employees found</p>
                      <p className="text-xs text-[#9ca3af] mt-1">
                        {reviewerSearch ? "Try a different search term" : "No employees available"}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 gap-2">
                    {listToShow.map((reviewer) => {
                      const selected = selectedReviewer?.id === reviewer.id;
                      const initials = (reviewer.name || "").split(" ").filter(Boolean).map(n => n[0]).join("").slice(0, 2).toUpperCase();
                      return (
                        <button
                          key={reviewer.id || reviewer.email}
                          onClick={() => setSelectedReviewer(selected ? null : reviewer)}
                          className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left w-full
                            ${selected
                              ? "border-blue-400 bg-blue-50 shadow-md"
                              : "border-[#e8ecf4] bg-white hover:border-blue-200 hover:shadow-sm"
                            }`}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0
                            ${selected ? "bg-gradient-to-br from-blue-500 to-blue-600" : "bg-gradient-to-br from-slate-400 to-slate-500"}`}>
                            {initials}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`font-semibold text-sm truncate ${selected ? "text-blue-900" : "text-[#111318]"}`}>
                              {reviewer.name}
                            </p>
                            <p className="text-xs text-[#616e89] truncate">{reviewer.email}</p>
                            {reviewer.department && reviewer.department !== "N/A" && (
                              <p className="text-xs text-[#9ca3af] truncate mt-0.5">{reviewer.department}</p>
                            )}
                          </div>
                          {selected && <CheckCircle className="!text-[20px] text-blue-600 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-[#eef2f7]">
              <Button
                onClick={() => {
                  setReviewerDialog(false);
                  setReviewerSearch("");
                  setReviewerSuggestions([]);
                  setSelectedReviewer(null);
                  setPendingSubmitPayload(null);
                }}
                sx={{ color: "#616e89", textTransform: "none" }}>
                Cancel
              </Button>
              <Button
                variant="contained"
                onClick={handleReviewerSubmit}
                disabled={!selectedReviewer || submittingReviewer}
                startIcon={submittingReviewer ? <CircularProgress size={16} color="inherit" /> : null}
                sx={{
                  borderRadius: "12px",
                  textTransform: "none",
                  px: 4,
                  backgroundColor: "#2463eb",
                  "&:hover": { backgroundColor: "#1d4ed8" },
                  "&:disabled": { backgroundColor: "#e2e8f0 !important", color: "#94a3b8 !important" }
                }}>
                {submittingReviewer
                  ? "Submitting..."
                  : selectedReviewer
                    ? `Submit to ${selectedReviewer.name.split(" ")[0]}`
                    : "Select a Viewer"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
