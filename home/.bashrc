#
# ~/.bashrc
#

# If not running interactively, don't do anything
[[ $- != *i* ]] && return

alias ls='ls --color=auto'
alias grep='grep --color=auto'
PS1='[\u@\h \W]\$ '
export VOLTA_HOME="$HOME/.volta"
export PATH="$VOLTA_HOME/bin:$PATH"

export PATH="$PATH:$HOME/.dotnet/tools"


# Added by Antigravity CLI installer
export PATH="$HOME/.local/bin:$PATH"

# mise: versiones de Node/npm por proyecto (ver docs/09-mise.md)
eval "$(mise activate bash --shims)"
