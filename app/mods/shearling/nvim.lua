-- Loaded only by the Neovim that shearling starts. Records the open note in .context/note.json
-- (this is its only writer) and reopens it on the next start.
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

local function reopen()
    local ok, saved = pcall(function()
        return vim.json.decode(table.concat(vim.fn.readfile(state)))
    end)
    if ok and vim.fn.argc() == 0 and vim.fn.filereadable(root .. "/" .. saved.note) == 1 then
        vim.cmd.edit(vim.fn.fnameescape(root .. "/" .. saved.note))
    end
end

if vim.v.vim_did_enter == 1 then
    reopen()
else
    vim.api.nvim_create_autocmd("VimEnter", { once = true, nested = true, callback = vim.schedule_wrap(reopen) })
end
