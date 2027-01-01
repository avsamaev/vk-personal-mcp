#!/bin/zsh
cd "${0:A:h}" || exit 1
read -rs 'key?Личный токен VK (ввод скрыт) > '
echo
if [[ -z "$key" || "$key" == *[^a-zA-Z0-9._~-]* ]]; then
 echo 'Вставьте только токен без URL.'
 exit 1
fi
account=$(print -rn -- "$key" | /usr/local/bin/node server.mjs check) || exit 1
print -r -- "add-generic-password -U -a personal -s vk-personal-mcp -w $key" | /usr/bin/security -i >/dev/null 2>&1 || { echo "Ошибка Связки ключей"; exit 1; }
stored=$(/usr/bin/security find-generic-password -a personal -s vk-personal-mcp -w)
[[ "$stored" == "$key" ]] || { echo 'Не удалось сохранить токен'; exit 1; }
echo "Подключён $account. Чтение диалогов проверено."
