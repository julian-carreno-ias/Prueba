# ** Guía rápida para configurar Contact Manager**  #

1. Descargar Software
1. Configurar Variables de entorno
1. Hacer Pull del repositorio de Git del modulo requerido
1. Hacer checkOut de las librerías compartidas y de la ruta escritura
1. Ejecutar script de configuración local


## Descargar Software ##
### Herramientas ###

	Java
	Ant
	Tortoise
	Maven
	SourceTree
Si necesita conocer las rutas estandar de instalacion de clic [aqui](https://www.somossura.com/sites/negocio/seguros/core-seguros/_layouts/15/WopiFrame.aspx?sourcedoc=/sites/negocio/seguros/core-seguros/ArquitecturaeInfraestructura/SUGW%20ARQ%20Estandar%20Local.xlsx&action=default)

## Binarios ##
	
		Claim
		Billing
		Policy
		ContactManager
Para descargar los binarios que necesite de XCenter de clic [aqui](http://inmdecvd02.suranet.com:4747/svn/segurosComun/CoreGuidewire)

## Configurar Variables de entorno ##

### Variables ###

		ANT_HOME=C:\apps\ant-1.8.2
		JAVA_HOME=C:\apps\java\jdk-1.7.0_80
		MAVEN_HOME=C:\apps\apache-maven-3.3.9

		Path=%JAVA_HOME%\bin;%ANT_HOME%\bin;%MAVEN_HOME%\bin;…


## Hacer Pull del repositorio de Git del modulo requerido ##

En la [ruta](https://www.somossura.com/sites/negocio/seguros/core-seguros/_layouts/15/WopiFrame.aspx?sourcedoc=/sites/negocio/seguros/core-seguros/ArquitecturaeInfraestructura/SUGW%20ARQ%20Descarga%20inicial%20Git.docx&action=default), se encuentra un instructivo en caso que necesite hacer un paso a paso de la operación inicial sobre el repositorio. 
Después de descargar la información del repositorio recuerde Hacer clic sobre cada una de las carpetas de los submodulos



## Hacer checkOut de las librerías compartidas y de la ruta escritura ##

Para hacer Checkout de librerías compartidas con el tortoise desde el SVN se asocian las siguientes rutas:

**C:\apps\server\wls-12c.1.3\librerias** desde: [http://inmdecvd02.suranet.com:4747/svn/libs/dllo/wls12.1.3](http://inmdecvd02.suranet.com:4747/svn/libs/dllo/wls12.1.3)

**C:\apps\server\wls-12c.1.3\extLibs** desde: [http://inmdecvd02.suranet.com:4747/svn/libs/extLibs](http://inmdecvd02.suranet.com:4747/svn/libs/extLibs)

**C:\u01\escritura_12.1.3** desde:
[http://inmdecvd02.suranet.com:4747/svn/libs/dllo/escritura_12.1.3](http://inmdecvd02.suranet.com:4747/svn/libs/dllo/escritura_12.1.3)


## Ejecutar script de configuración local ##

		El Script de configuración local se encuentra en:
		C:\apps\server\wls-12c.1.3\librerias\guidewire\1.0\configIdea.cmd