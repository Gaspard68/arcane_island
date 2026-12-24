<?php

namespace App\Support;

use Illuminate\Support\Facades\File;

/**
 * La page du jeu, découpée pour s'ouvrir plus vite.
 *
 * resources/game/index.html reste le seul fichier du jeu. À la première visite d'une version, ses gros scripts sont
 * rangés dans des fichiers à part (/jeu/<empreinte>.js) que le navigateur garde : ensuite, il ne télécharge que ce qui a changé.
 */
class GamePage
{
    /** Un script plus court que ça reste dans la page. */
    private const MIN_BYTES = 20000;

    /** Nombre de modules rangés dans un même fichier. */
    private const MODULES_PER_FILE = 10;

    /** Un fichier qui n'est plus utilisé est gardé 30 jours, pour les pages encore ouvertes. */
    private const KEEP_SECONDS = 30 * 86400;

    /** Page rechargée une seule fois si un fichier manque (mise à jour pendant le chargement). */
    private const ON_ERROR = "try{if(!sessionStorage.getItem('jeu_recharge')){sessionStorage.setItem('jeu_recharge','1');location.reload()}}catch(e){}";

    public static function source(): string
    {
        return resource_path('game/index.html');
    }

    public static function dir(): string
    {
        return storage_path('framework/jeu');
    }

    /** Le chemin de la page découpée (fabriquée si besoin). */
    public static function path(): string
    {
        $source = self::source();
        $page = self::dir().'/page-'.md5(File::lastModified($source).'-'.File::size($source).'-'.File::lastModified(__FILE__)).'.html';
        if (! File::exists($page)) {
            File::ensureDirectoryExists(self::dir());
            self::clean();
            File::replace($page, self::split(File::get($source)));
        }

        return $page;
    }

    /** Remplace les gros scripts de la page par des liens vers des fichiers. */
    public static function split(string $html): string
    {
        $out = '';
        $mods = [];
        $at = 0;
        // on avance de balise en balise : la page est trop longue pour une expression régulière
        while (($start = strpos($html, '<script', $at)) !== false) {
            $open = strpos($html, '>', $start) + 1;
            $close = strpos($html, '</script>', $open);
            $attributes = substr($html, $start + 7, $open - $start - 8);
            $code = substr($html, $open, $close - $open);
            $out .= substr($html, $at, $start - $at);
            $at = $close + 9;
            if (str_starts_with($attributes, ' id="mod-')) {
                // chaque module est protégé : une erreur dans l'un n'arrête pas les autres
                $mods[] = "try {\n".$code."\n} catch (e) { console.error(e); }\n";
                if (count($mods) === self::MODULES_PER_FILE || str_starts_with(ltrim(substr($html, $at, 20)), '<!-- /MODS')) {
                    $out .= self::link(implode('', $mods));
                    $mods = [];
                }
            } elseif ($attributes === '' && strlen($code) >= self::MIN_BYTES) {
                $out .= self::link($code);
            } else {
                $out .= substr($html, $start, $at - $start);
            }
        }

        return $out.substr($html, $at);
    }

    /** Un fichier du jeu, compressé (gzip), ou null s'il n'existe pas. */
    public static function file(string $hash): ?string
    {
        $file = self::dir()."/$hash.js.gz";

        return File::exists($file) ? File::get($file) : null;
    }

    private static function link(string $code): string
    {
        $hash = substr(sha1($code), 0, 20);
        $file = self::dir()."/$hash.js.gz";
        File::ensureDirectoryExists(self::dir());
        File::exists($file) ? touch($file) : File::replace($file, gzencode($code, 9));

        return '<script src="/jeu/'.$hash.'.js" onerror="'.self::ON_ERROR.'"></script>';
    }

    private static function clean(): void
    {
        foreach (File::files(self::dir()) as $file) {
            if ($file->getMTime() < time() - self::KEEP_SECONDS) {
                File::delete($file->getPathname());
            }
        }
    }
}
