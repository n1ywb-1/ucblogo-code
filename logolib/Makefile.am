logolibdir=$(pkgdatadir)/logolib

dist_logolib_DATA = RENAME-GRAVE-ACCENT RENAME-NUMBER-SIGN agent.post	\
 asklogo asklogomixed asktext backslashedp backslashedQ buryall buryname cascade cascade.2 case	\
 closeall combine cond crossmap dequeue do.until do.while edall edn	\
 edns edpl edpls edps emacs.debug ern erpl filep fileQ filter find	\
 for foreach gensym ignore invoke iseq jsonfield jsonstring localmake macroexpand map	\
 map.se mdarray mditem mdsetitem Messages Messages.fr Messages.sp modelrequest \
 Messages.zh_TW name namelist pen pick pllist poall pon pons pop popl	\
 popls pops pots push Qrest queue quoted reduce remdup remove reverse	\
 rseq savel setpen transfer unburyall unburyname until while xcor	\
 ycor

install-data-hook:
	(cd "$(DESTDIR)$(logolibdir)" && \
	mv -v RENAME-GRAVE-ACCENT '`' && \
	mv -v RENAME-NUMBER-SIGN '#')

uninstall-hook:
	(cd "$(DESTDIR)$(logolibdir)" && \
	rm -f '`' && \
	rm -f '#')
