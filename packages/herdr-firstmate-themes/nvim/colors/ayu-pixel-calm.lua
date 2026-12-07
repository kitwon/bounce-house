-- ~/.config/nvim/colors/ayu-pixel-calm.lua
-- Low-saturation Ayu Calm companion colorscheme for Herdr + Firstmate square-cornered panes.

vim.cmd("highlight clear")
if vim.fn.exists("syntax_on") == 1 then
  vim.cmd("syntax reset")
end
vim.g.colors_name = "ayu-pixel-calm"

local light = vim.o.background == "light"
local p = light and {
  bg  = "#f7f6f2", alt = "#eeede7", chr = "#e4e2da", brd = "#cfccc0", sel = "#dce3ea",
  fg  = "#424a57", mut = "#76808f", red = "#b85d56", grn = "#5e8549", amb = "#b07830",
  blu = "#3f7699", pur = "#786094", cyn = "#3e8278"
} or {
  bg  = "#1c212b", alt = "#161a22", chr = "#202632", brd = "#2d3544", sel = "#2d3648",
  fg  = "#c7ccd6", mut = "#7a8699", red = "#cf7872", grn = "#8eb379", amb = "#d4a66a",
  blu = "#73a7c4", pur = "#a88ec2", cyn = "#75b5aa"
}

local hl = function(g, o) vim.api.nvim_set_hl(0, g, o) end
hl("Normal",          { fg = p.fg,  bg = p.bg })
hl("NormalNC",        { fg = p.fg,  bg = p.bg })
hl("NormalFloat",     { fg = p.fg,  bg = p.alt })
hl("FloatBorder",     { fg = p.brd, bg = p.alt })
hl("WinSeparator",    { fg = p.brd, bg = p.bg })
hl("CursorLine",      { bg = p.chr })
hl("LineNr",          { fg = p.mut })
hl("CursorLineNr",    { fg = p.amb, bold = true })
hl("Visual",          { bg = p.sel })
hl("Search",          { fg = p.bg,  bg = p.amb })
hl("StatusLine",      { fg = p.fg,  bg = p.chr })
hl("StatusLineNC",    { fg = p.mut, bg = p.alt })
hl("Pmenu",           { fg = p.fg,  bg = p.chr })
hl("PmenuSel",        { fg = p.fg,  bg = p.sel, bold = true })
hl("Comment",         { fg = p.mut, italic = true })
hl("Constant",        { fg = p.amb })
hl("String",          { fg = p.grn })
hl("Function",        { fg = p.blu })
hl("Keyword",         { fg = p.amb })
hl("Statement",       { fg = p.amb })
hl("Type",            { fg = p.cyn })
hl("Special",         { fg = p.pur })
hl("DiagnosticError", { fg = p.red })
hl("DiagnosticWarn",  { fg = p.amb })
hl("DiagnosticInfo",  { fg = p.blu })
hl("DiagnosticHint",  { fg = p.cyn })
hl("DiffAdd",         { bg = light and "#e2ede0" or "#223029" })
hl("DiffChange",      { bg = light and "#e4ebf2" or "#222c3a" })
hl("DiffDelete",      { bg = light and "#f2e2e0" or "#332326" })
