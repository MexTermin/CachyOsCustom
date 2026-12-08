source /usr/share/cachyos-fish-config/cachyos-config.fish
# overwrite greeting
# potentially disabling fastfetch
#function fish_greeting
#    # smth smth
#end
set -gx VOLTA_HOME "$HOME/.volta"
set -gx PATH "$VOLTA_HOME/bin" $PATH
fish_add_path "$HOME/.dotnet/tools"
# Added by Antigravity CLI installer
set -gx PATH "$HOME/.local/bin" $PATH
# opencode
fish_add_path "$HOME/.opencode/bin" "$HOME/.cargo/bin" "$HOME/.dotnet"
set -gx DOTNET_ROOT "$HOME/.dotnet"
mise activate fish --shims | source
