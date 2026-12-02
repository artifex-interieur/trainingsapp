# Test de rekenregels zonder SketchUp:  ruby test/layout_test.rb
require 'minitest/autorun'
require_relative '../src/interieur_toolkit/layout'

L = InterieurToolkit::Layout

class LayoutTest < Minitest::Test
  def test_grid_by_spacing_is_centered
    us = L.axis_positions(0, 5000, 'afstand', 1200, 400)
    assert_equal 4, us.size # (5000-800)/1200 = 3,5 -> 4 lampen
    assert_in_delta 5000 - us.last, us.first, 0.001
    assert_in_delta 1200, us[1] - us[0], 0.001
  end

  def test_grid_by_count_has_half_spacing_at_edges
    assert_equal [500.0, 1500.0, 2500.0], L.axis_positions(0, 3000, 'aantal', 3, 0)
  end

  def test_small_room_gets_one_centered_lamp
    assert_equal [1000.0], L.axis_positions(0, 2000, 'afstand', 1800, 400)
  end

  def test_grid_combines_axes
    assert_equal 6, L.grid_positions(0, 3000, 0, 2000, 'aantal', 3, 2).size
  end

  def test_zero_spacing_is_rejected
    assert_raises(ArgumentError) { L.axis_positions(0, 3000, 'afstand', 0, 0) }
  end

  def test_line_fractions
    f = L.line_fractions(3000, 3, 300)
    assert_in_delta 0.1, f.first, 1e-9
    assert_in_delta 0.5, f[1], 1e-9
    assert_in_delta 0.9, f.last, 1e-9
    assert_equal [0.5], L.line_fractions(3000, 1, 300)
  end

  def test_kelvin_colors
    assert_equal 255, L.kelvin_to_rgb(2700)[0]
    assert L.kelvin_to_rgb(2700)[2] < L.kelvin_to_rgb(5000)[2], '2700 K is warmer dan 5000 K'
  end

  def test_summer_time_2026
    # 2026: zomertijd van 29 maart t/m 24 oktober
    refute L.summer_time?(2026, 3, 28)
    assert L.summer_time?(2026, 3, 29)
    assert L.summer_time?(2026, 7, 1)
    assert L.summer_time?(2026, 10, 24)
    refute L.summer_time?(2026, 10, 25)
    refute L.summer_time?(2026, 12, 21)
  end

  def test_cabinet_two_doors
    parts = L.cabinet_parts('width' => 1200, 'height' => 720, 'depth' => 600, 'sections' => 2, 'front' => 'deuren', 'shelves' => 1)
    doors = parts.select { |p| p['role'] == 'front' }
    assert_equal 2, doors.size
    assert_in_delta 597, doors.first['w'], 0.001 # 600 - voeg 3
    assert_equal 2, parts.count { |p| p['role'] == 'handle' }
    assert_equal 2, parts.count { |p| p['name'].start_with?('Legplank') }
    assert_equal 1, parts.count { |p| p['name'].start_with?('Tussenwand') }
    parts.each { |p| assert p['x'] >= -0.001 && p['x'] + p['w'] <= 1200.001, "#{p['name']} valt binnen de breedte" }
    parts.each { |p| assert p['z'] + p['h'] <= 720.001, "#{p['name']} valt binnen de hoogte" }
    handles = parts.select { |p| p['role'] == 'handle' }
    assert handles[0]['x'] > 400 && handles[1]['x'] < 800, 'grepen zitten bij het midden'
  end

  def test_cabinet_drawers_and_strings
    parts = L.cabinet_parts('width' => '800', 'height' => '500', 'sections' => '1', 'front' => 'laden', 'drawers' => '3', 'plinth' => '0')
    assert_equal 3, parts.count { |p| p['role'] == 'front' }
    assert_equal 0, parts.count { |p| p['name'].start_with?('Legplank') }
    assert_equal 0, parts.count { |p| p['role'] == 'plinth' }
  end

  def test_cabinet_rejects_impossible_sizes
    assert_raises(ArgumentError) { L.cabinet_parts('width' => 300, 'sections' => 6) }
    assert_raises(ArgumentError) { L.cabinet_parts('height' => 120, 'plinth' => 100) }
  end

  def test_names
    assert_equal 'Kast 1200×720×600 – 2 deuren', L.cabinet_name({})
    assert_equal 'Wandplank 800×250×25', L.cabinet_name('type' => 'wandplank', 'width' => 800, 'depth' => 250, 'thickness' => 25)
    assert_equal 1, L.cabinet_parts('type' => 'wandplank', 'width' => 800, 'depth' => 250, 'thickness' => 25).size
  end
end
