-- Loaded only by the Neovim that shearling starts. Records the open note in .context/note.json
-- (this is its only writer) and reopens it on the next start, or else the last note edited.
local root = vim.fn.getcwd()
local state = root .. "/.context/note.json"

-- buf's path from root if it's a note or a practice sheet, else nil.
local function note_path(buf)
    local path = vim.api.nvim_buf_get_name(buf)
    local rel = vim.startswith(path, root .. "/") and path:sub(#root + 2) or ""
    local folder, ext = rel:match("^subjects/[^/]+/(%w+)/.+%.(%w+)$")
    if (folder == "notes" or folder == "practice") and (ext == "typ" or ext == "md") then
        return rel
    end
end

vim.api.nvim_create_autocmd("BufEnter", {
    group = vim.api.nvim_create_augroup("shearling", { clear = true }),
    callback = function(ev)
        local note = note_path(ev.buf)
        if note then
            local tmp = state .. ".tmp"
            vim.fn.writefile({ vim.json.encode({ note = note }) }, tmp)
            vim.uv.fs_rename(tmp, state)
        end
    end,
})

-- What the picker calls, through --remote-expr.
Shearling = {}

local function note_buffers()
    local bufs = vim.tbl_filter(function(info)
        return note_path(info.bufnr) ~= nil
    end, vim.fn.getbufinfo({ buflisted = 1 }))
    table.sort(bufs, function(a, b)
        return a.lastused > b.lastused
    end)
    return bufs
end

function Shearling.open_notes()
    return vim.json.encode(vim.tbl_map(function(info)
        return note_path(info.bufnr)
    end, note_buffers()))
end

-- Closes a note, keeping its windows. Returns why it couldn't, or "".
function Shearling.close(note)
    local target, other
    for _, info in ipairs(note_buffers()) do
        if note_path(info.bufnr) == note then
            target = info
        else
            other = other or info.bufnr
        end
    end
    if not target then
        return ""
    end
    if target.changed == 1 then
        return "It has unsaved changes"
    end
    for _, win in ipairs(target.windows) do
        vim.api.nvim_win_set_buf(win, other or vim.api.nvim_create_buf(true, false))
    end
    vim.api.nvim_buf_delete(target.bufnr, {})
    return ""
end

local function last_open()
    local ok, saved = pcall(function()
        return vim.json.decode(table.concat(vim.fn.readfile(state)))
    end)
    local path = ok and root .. "/" .. saved.note
    return path and vim.fn.filereadable(path) == 1 and path or nil
end

local function last_edited()
    local notes = vim.fn.glob(root .. "/subjects/*/notes/**/*.{typ,md}", true, true)
    table.sort(notes, function(a, b)
        return vim.fn.getftime(a) > vim.fn.getftime(b)
    end)
    return notes[1]
end

local function reopen()
    local note = vim.fn.argc() == 0 and (last_open() or last_edited())
    if note then
        vim.cmd.edit(vim.fn.fnameescape(note))
    end
end

if vim.v.vim_did_enter == 1 then
    reopen()
else
    vim.api.nvim_create_autocmd("VimEnter", { once = true, nested = true, callback = vim.schedule_wrap(reopen) })
end
