<?php

namespace Tests\Feature;

use App\Support\GamePage;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class GamePageTest extends TestCase
{
    private function scripts(string $html): array
    {
        preg_match_all('~src="/jeu/([0-9a-f]{20})\.js"~', $html, $m);

        return $m[1];
    }

    public function test_la_page_est_legere_et_ses_scripts_contiennent_tout_le_jeu(): void
    {
        $page = file_get_contents($this->get('/')->assertOk()->baseResponse->getFile()->getPathname());
        $source = file_get_contents(GamePage::source());
        $this->assertLessThan(strlen($source) / 10, strlen($page));
        $code = '';
        foreach ($this->scripts($page) as $hash) {
            $code .= gzdecode(GamePage::file($hash));
        }
        foreach (explode('<script id="mod-', $source) as $i => $part) {
            $mod = substr($part, strpos($part, '>') + 1, strpos($part, '</script>') - strpos($part, '>') - 1);
            $this->assertTrue($i === 0 || str_contains($code, $mod), 'module absent : '.substr($part, 0, 40));
        }
        $this->assertStringContainsString("const GAME_VERSION = '", $code);
    }

    public function test_un_script_est_garde_longtemps_avec_ou_sans_compression(): void
    {
        $hash = $this->scripts(File::get(GamePage::path()))[0];
        $zip = $this->get("/jeu/$hash.js", ['Accept-Encoding' => 'gzip'])->assertOk()->assertHeader('Content-Encoding', 'gzip');
        $this->assertStringContainsString('immutable', $zip->headers->get('Cache-Control'));
        $plain = $this->get("/jeu/$hash.js", ['Accept-Encoding' => ''])->assertOk()->assertHeaderMissing('Content-Encoding');
        $this->assertSame(gzdecode($zip->getContent()), $plain->getContent());
        $this->get('/jeu/'.str_repeat('0', 20).'.js')->assertNotFound();
    }

    public function test_les_vieux_fichiers_sont_enleves_a_la_version_suivante(): void
    {
        $page = GamePage::path();
        $old = GamePage::dir().'/vieux.js.gz';
        File::put($old, '');
        touch($old, time() - 40 * 86400);
        File::delete($page);
        $this->assertSame($page, GamePage::path());
        $this->assertFileExists($page);
        $this->assertFileDoesNotExist($old);
    }
}
