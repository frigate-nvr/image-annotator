import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Button } from './Button'

function renderButton(props: Omit<Parameters<typeof Button>[0], 'children'>) {
  render(<Button {...props}>Label</Button>)
  return screen.getByText('Label')
}

describe('Button', () => {
  // The variant props only change class names, so these pin the exact class
  // list of each. Note that `sm` and `xs` are added on top of the default size
  // classes ("text-lg font-semibold py-2 px-4" applies whenever xl is not
  // set), so which size wins depends on the order of the generated CSS.
  it('default', () => {
    expect(renderButton({}).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800"`
    )
  })

  it('xs', () => {
    expect(renderButton({ xs: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-sm py-2 px-2 text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800"`
    )
  })

  it('sm', () => {
    expect(renderButton({ sm: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-base font-medium py-2 px-3 text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800"`
    )
  })

  it('xl', () => {
    expect(renderButton({ xl: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center font-extrabold text-xl py-4 px-6 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800"`
    )
  })

  it('secondary', () => {
    expect(renderButton({ secondary: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 bg-white text-gray-700 border-gray-400 hover:bg-gray-100 active:bg-white"`
    )
  })

  it('red', () => {
    expect(renderButton({ red: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-red-500 border-gray-100 hover:bg-red-600 active:bg-red-500"`
    )
  })

  it('green', () => {
    expect(renderButton({ green: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-green-600 border-gray-100 hover:bg-green-700 active:bg-green-600"`
    )
  })

  it('full', () => {
    expect(renderButton({ full: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800 w-full"`
    )
  })

  it('disabled', () => {
    expect(renderButton({ disabled: true }).className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800 opacity-50 cursor-not-allowed pointer-events-none"`
    )
  })

  it('loading shows a spinner before the children', () => {
    const button = renderButton({ loading: true })
    expect(button.className).toMatchInlineSnapshot(
      `"inline-flex rounded-md border items-center justify-center text-lg font-semibold py-2 px-4 text-white bg-primary-700 border-gray-100 hover:bg-primary-900 active:bg-primary-800"`
    )
    const spinner = button.firstElementChild
    expect(spinner?.tagName.toLowerCase()).toBe('svg')
    expect(spinner).toHaveClass('animate-spin')
    expect(button.lastChild?.textContent).toBe('Label')
  })

  it('has no spinner unless loading', () => {
    const button = renderButton({})
    expect(button.querySelector('svg')).toBeNull()
    expect(button.textContent).toBe('Label')
  })

  it('renders a div, so it relies on an enclosing <button> for interaction', () => {
    expect(renderButton({}).tagName).toBe('DIV')
  })
})
