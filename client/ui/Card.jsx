export function Card({ as: Tag = 'section', tone = 'paper', className = '', children, ...rest }) {
  return (
    <Tag className={`card card-${tone} ${className}`} {...rest}>
      {children}
    </Tag>
  )
}

export default Card
