<?php

namespace Tests\Unit;

use App\Support\Chess;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Les règles des échecs du serveur (roque, prise en passant, promotion, clouage, mat et pat). */
class ChessTest extends TestCase
{
    public function test_vingt_coups_au_depart(): void
    {
        $g = Chess::replay([]);
        $n = 0;
        foreach (range('a', 'h') as $from) {
            foreach (range('a', 'h') as $to) {
                foreach (['13', '23', '24', '75'] as $rows) {
                    $n += $g->legal($from.$rows[0].$to.$rows[1]) ? 1 : 0;
                }
            }
        }
        $this->assertSame(20, $n);
    }

    /** @return array<string, array{0: string, 1: list<string>, 2: list<string>}> coups joués, permis ensuite, interdits ensuite */
    public static function rules(): array
    {
        return [
            'tour bloquée, pion trop loin, pièce adverse' => ['', ['b1c3', 'e2e4'], ['a1a3', 'e2e5', 'e7e5', 'e4e5', 'b1d2']],
            'petit roque' => ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', ['e1g1'], ['e1c1']],
            'pas de roque après avoir bougé le roi' => ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1e2 f8e7 e2e1 e7f8', [], ['e1g1']],
            'pas de roque sans la tour' => ['g1f3 b7b6 g2g3 c8b7 f1g2 b7f3 a2a3 f3g2 a3a4 g2h1', [], ['e1g1']],
            'pas de roque à travers un échec' => ['e2e4 b7b6 g1f3 c8a6 f1a6 b8a6 d2d3 a6b4 a2a3 b4d3', ['c2d3', 'e1e2', 'd1d3'], ['e1g1']],
            'roque passant sur une case attaquée' => ['e2e4 b7b6 g1f3 c8a6 f1b5 a6b5', [], ['e1g1']],
            'grand roque' => ['d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7', ['e1c1'], ['e1g1']],
            'grand roque des noirs' => ['d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 e1c1', ['e8c8'], ['e8g8']],
            'prise en passant' => ['e2e4 a7a6 e4e5 d7d5', ['e5d6'], ['e5f6']],
            'prise en passant trop tard' => ['e2e4 a7a6 e4e5 d7d5 a2a3 a6a5', [], ['e5d6']],
            'le pion pris en passant disparaît' => ['e2e4 a7a6 e4e5 d7d5 e5d6 a6a5', ['d6c7', 'd1g4'], ['d5d6']],
            'pièce clouée' => ['e2e4 e7e5 d2d4 f8b4', ['c2c3', 'b1c3', 'e1e2'], ['a2a3', 'd4e5']],
            'les deux rois ne se touchent pas' => ['e2e4 e7e5 e1e2 e8e7 e2d3 e7d6 d3c4 a7a6', ['c4b4', 'c4b3'], ['c4d5']],
            'promotion' => ['a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6', ['b7a8d', 'b7a8c', 'b7a8t'], ['b7b8d', 'b7a8']],
            'pièce promue' => ['a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8d h6h5', ['a8b8', 'a8f3'], ['a8c7']],
        ];
    }

    /**
     * @param  list<string>  $yes
     * @param  list<string>  $no
     */
    #[DataProvider('rules')]
    public function test_regles(string $played, array $yes, array $no): void
    {
        $g = Chess::replay(array_filter(explode(' ', $played)));
        $this->assertNull($g->over());
        foreach ($yes as $m) {
            $this->assertTrue($g->legal($m), "$m doit être permis");
        }
        foreach ($no as $m) {
            $this->assertFalse($g->legal($m), "$m doit être refusé");
        }
    }

    public function test_fin_de_partie(): void
    {
        $this->assertSame('mat', Chess::replay(explode(' ', 'f2f3 e7e5 g2g4 d8h4'))->over());
        // le pat le plus court connu (Sam Loyd)
        $this->assertSame('pat', Chess::replay(explode(' ', 'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6'))->over());
        // 50 coups chacun sans prise ni pion
        $round = ['b1c3', 'b8c6', 'c3b1', 'c6b8'];
        $this->assertNull(Chess::replay(array_slice(array_merge(...array_fill(0, 25, $round)), 0, 99))->over());
        $this->assertSame('pat', Chess::replay(array_merge(...array_fill(0, 25, $round)))->over());
    }
}
