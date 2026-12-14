#!/bin/sh
# Set up Ethernet and WiFi, control backlight, and do other undocumented fun.
# 0BSD 2019 Denys Nykula <nykula@ukr.net>
# Usage: ctl net|led|...
eat() { while read x; do ${ECHO:-printf '%s\n'} "$x"; done; }
tip() { echo "===> [Tip] $@"; }
wait() { for i in {1..4}; do echo -n .; sleep 1; done; }
if test "$1" = lp; then ifconfig -a |grep -o ^$2'[a-z0-9]*'
elif test "$1" = disco; then rfkill block wlan; for i in e w
  do ifconfig `ctl lp $i` down; done; kill `pgrep dhcp` `pgrep wpa_supplicant`
elif test "$1" = net; then ctl disco; rfkill unblock wlan; wait; for i in e w
  do ifconfig `ctl lp $i` up; done
  (wpa_supplicant -i`ctl lp w` -c /etc/wpa*.conf; sleep 8; wpa_cli scan)&
  if busybox udhcpc -fnqi`ctl lp e`;then rfkill block wlan; pkill wpa_supplicant
  tip Ctrl+D to off; cat; ctl disco; exit; fi; ifconfig `ctl lp e` down
  wpa_cli scan_results; if ! wpa_cli status |grep -q wpa_state=COMPLETED; then
    tip ctl wpa YOUR_NET [or] ctl ess NO_PASS [then] Ctrl+D; sh; fi
  pkill -HUP wpa_supplicant;busybox udhcpc -fnqi`ctl lp w`;echo `wpa_cli status`
  tip Ctrl+D to off; wpa_cli; ctl disco
elif test "$1" = dentry; then
  printf '[Desktop Entry]\nExec=%s\nName=%s\nType=Application\nVersion=1.0\n' "$2" "$3"
elif test "$1" = del; then
  perl -i -0pe "s/\nnetwork=\{\s*?ssid=\"$2\"[\s\S]*?\}//" /etc/wpa*.conf 
elif test "$1" = ess; then >>/etc/wpa_supplicant.conf printf \
  'network={\nssid="%s"\nkey_mgmt=NONE\n}\n' "$2"
elif test "$1" = wpa; then >>/etc/wpa_supplicant.conf wpa_passphrase "$2"
elif test "$1" = eml; then perl -pe 'use MIME::QuotedPrint;$_=decode_qp($_)'
elif test "$1" = hjk; then while read -sn1 x; do case $x in '')echo l;;
  e|h|j|k|l|r|s|z)echo $x;; q|`echo -e '\04'`)echo q; exit;;
  `echo -e '\e'`)read -n1 y; if test $y = [; then read -n1 z; case $z in
    D)echo h;; B)echo j;; A)echo k;; C)echo l;;
    5|6)read -sn1 a; case $z$a in 5~)echo Up;; 6~)echo Dn
    esac; esac; fi; if test $y = O; then read -n1 z; case $z in
    S)echo e; esac; fi;; *) echo; esac; done
elif test "$1" = led; then f=`ls /sys/class/backlight/*/brightness`
  fm=`dirname $f`/max_brightness; echo `cat $f`/`cat $fm`; ctl hjk |
  while read x;do b=`cat $f`; >$f 2>/dev/null expr $b + `case $x in
  h)echo -1;; j)echo -100;; k)echo 100;; l)echo 1;; Dn)echo -500;; Up)echo 500
  esac`; echo -e '\r\033[1A\033[J'`cat $f`/`cat $fm`; done
elif test "$1" = dev; then cd /$2
  for i in 'devtmpfs - dev' 'proc - proc' 'sysfs - sys';do mount -t$i;done
  mkdir dev/pts;for i in 'devpts - dev/pts';do mount -t$i;done
elif test "$1" = ren; then xs=`mktemp`; ys=`mktemp`; zs=`mktemp`; shift
  ls -1d -- "$@" |tee $xs |>$ys ${CAT:-eat};vi $ys; i=0;while read y;do((i++))
  alias y="$y" x="`sed $i\!d $xs`"; x="`alias x |sed 's/^.*\?=//'`"
  y="`alias y |sed 's/^.*\?=//'`"; test "$x" != "$y" &&>>$zs echo -E \
  mv -v "$x" "$y"; done <$ys; vi $zs &&eval "`cat $zs`"; rm $xs $ys $zs
elif test "$1" = cp; then R=`mktemp`; u=`mktemp`
  pkg_info -R \* |perl -0pe 's/(^|\n)I.*:\n*(R.*:(\n.+)+|\*.*\n\*.*)\n//g' |
  sed -E '/\d:$/!d;s/.* |-\d.*\d:$//g' |sort >$R
  pkg_info -u |sed -E 's/-\d.*\d .*//' |sort -u >$u; comm -23 $R $u; rm $R $u
elif test "$1" = c; then while test -n "`ctl cp`"
  do pkg_delete -v `ctl cp`; done
elif test "$1" = u; then for i in /usr/*src{,/*/.git/..};do cd $i;git pull;done
  for i in /usr/*src/dist*/*; do tar tf $i >/dev/null ||rm -r $i; done
  pkg_info -u |sed 's/-\d.*//' |while read i; do cd /usr/*src/*/$i; pwd
  bmake fetch-list |sh; done
elif test "$1" = epub; then d=`mktemp -d`; test -n "$d" ||exit; (cd $d
  unzip "$2"; find * -type f -exec mv "{}" . \;
  for j in {,x}html; do for i in *.$j; do cat "$i" |while read x
  do printf '%s ' "$x"; done >`basename "$i" .$j`.htm; done; done
  perl -0pe 's,(xt>)\s+(</nav.*)\s+(<c),\1\2\3,g' *.ncx |>toc.htm sed -E \
  's,^.+?>([^<]+)<.*?"([^"]+)\.x?html".*$,<a href="\2.htm">\2.htm \1</a><p>,'
  sed -i '/htm">/!d' toc.htm; find * -not -name '*.htm' -delete
  for i in 's/style="[^"]+"//g' "s/style='[^']+'//g" 's/class="[^"]+"//g' \
  "s/class='[^']+'//g" 's/<link[^>]+>//g' 's/<div/<p/g;s,/div>,/p>,g' \
  's,OEBPS/,,g' 's,<([^/apt]|/[^apt])[^>]*>,,g' 's,href="[^"/]*/,href=",g'
  do sed -Ei "$i" *; done; rm \*.{,x}htm{,l}); mv $d/* .; rm -r $d
else sed '/^# ctl/!d;s/# /usage: /' $0; sed '2!d;s/# /\n/' $0; fi
