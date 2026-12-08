# Disco de juegos (NTFS) de este equipo: lo repara y lo vuelve a montar
alias reparar_juegos="sudo ntfsfix -d /dev/nvme1n1p2 && sudo mount -a"
