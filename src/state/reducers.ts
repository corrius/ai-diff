import type { CommentThread, DiffFile, DraftLine } from "../types";

const assertNever = (value: never): never => {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
};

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
      return assertNever(action);
  }
}

export type CommentState = {
  comments: CommentThread[];
  draftLine: DraftLine;
  draftBody: string;
  loadingComments: boolean;
};

export type CommentAction =
  | { type: "setComments"; comments: CommentThread[] }
  | { type: "addComment"; comment: CommentThread }
  | { type: "removeComment"; id: string }
  | { type: "replaceComment"; tempId: string; comment: CommentThread }
  | { type: "setDraftLine"; line: DraftLine }
  | { type: "setDraftBody"; body: string }
  | { type: "setLoadingComments"; value: boolean };

export const initialCommentState: CommentState = {
  comments: [],
  draftLine: null,
  draftBody: "",
  loadingComments: false,
};

export function commentReducer(
  state: CommentState,
  action: CommentAction
): CommentState {
  switch (action.type) {
    case "setComments":
      return { ...state, comments: action.comments };
    case "addComment":
      return { ...state, comments: [...state.comments, action.comment] };
    case "removeComment":
      return {
        ...state,
        comments: state.comments.filter((comment) => comment.id !== action.id),
      };
    case "replaceComment":
      return {
        ...state,
        comments: state.comments.map((comment) =>
          comment.id === action.tempId ? action.comment : comment
        ),
      };
    case "setDraftLine":
      return { ...state, draftLine: action.line };
    case "setDraftBody":
      return { ...state, draftBody: action.body };
    case "setLoadingComments":
      return { ...state, loadingComments: action.value };
    default:
      return assertNever(action);
  }
}
