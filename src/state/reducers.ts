import type { CommentThread, DiffFile, DraftLine } from "../types";

export type DiffState = {
  files: DiffFile[];
  selectedFile: DiffFile | null;
  patch: string;
  fileFilter: string;
  loadingFiles: boolean;
  loadingPatch: boolean;
};

export type DiffAction =
  | { type: "setFiles"; files: DiffFile[] }
  | { type: "selectFile"; file: DiffFile | null }
  | { type: "setPatch"; patch: string }
  | { type: "setFileFilter"; value: string }
  | { type: "setLoadingFiles"; value: boolean }
  | { type: "setLoadingPatch"; value: boolean }
  | { type: "reset" };

export const initialDiffState: DiffState = {
  files: [],
  selectedFile: null,
  patch: "",
  fileFilter: "",
  loadingFiles: false,
  loadingPatch: false,
};

export function diffReducer(state: DiffState, action: DiffAction): DiffState {
  switch (action.type) {
    case "setFiles":
      return { ...state, files: action.files };
    case "selectFile":
      return { ...state, selectedFile: action.file };
    case "setPatch":
      return { ...state, patch: action.patch };
    case "setFileFilter":
      return { ...state, fileFilter: action.value };
    case "setLoadingFiles":
      return { ...state, loadingFiles: action.value };
    case "setLoadingPatch":
      return { ...state, loadingPatch: action.value };
    case "reset":
      return { ...initialDiffState };
    default:
      return state;
  }
}

export type CommentState = {
  comments: CommentThread[];
  draftLine: DraftLine;
  draftBody: string;
};

export type CommentAction =
  | { type: "setComments"; comments: CommentThread[] }
  | { type: "setDraftLine"; line: DraftLine }
  | { type: "setDraftBody"; body: string };

export const initialCommentState: CommentState = {
  comments: [],
  draftLine: null,
  draftBody: "",
};

export function commentReducer(
  state: CommentState,
  action: CommentAction
): CommentState {
  switch (action.type) {
    case "setComments":
      return { ...state, comments: action.comments };
    case "setDraftLine":
      return { ...state, draftLine: action.line };
    case "setDraftBody":
      return { ...state, draftBody: action.body };
    default:
      return state;
  }
}
